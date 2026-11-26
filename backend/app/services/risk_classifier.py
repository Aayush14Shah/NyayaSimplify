"""A6 real risk classifier: Gemini zero/few-shot is the primary path, with the DistilBERT+TF-IDF
OR-ensemble kept as a per-clause fallback.

Why: the local ensemble has only 24 "risky" training rows for a 66M-parameter model (severe
overfitting) and, on the 73-row held-out test set, caught 0 of 4 risky clauses (macro-F1 0.431).
Gemini zero/few-shot against the same rubric A2 used for labeling - not trained on these rows at
all, so the data-scarcity problem doesn't apply - caught all 4 and scored macro-F1 0.795 on the
same rows (see ml/a6_risk_classifier/a6_gemini_eval.py and its a6_outputs/gemini_eval/ results).
That's a decisive enough gap that Gemini replaces the ensemble as the decision-maker rather than
just joining it as a third OR-member: a weaker model never overrides a stronger one's correct call.

The local ensemble still runs on every clause regardless (cheap, synchronous, no network) and
still decides the final label when Gemini is unavailable (no `gemini_api_key` configured) or a
call fails (timeout, HTTP error, bad JSON) - transparent per-clause fallback, not a mode switch.

Rubric/few-shot examples are this file's own copy (`backend/app/data/risk_rubric/`) of the exact
files `ml/A2_labeling/` used to label the training data - keeps Gemini's notion of "risky"
consistent with the dataset's own labels, and keeps the backend deployable without the `ml/`
folder. Gemini calls run in a small thread pool (httpx.Client is thread-safe) since a document can
have dozens of clauses and this sits in the user's wait path - see pipeline.py.

Model folder layout for the local fallback (written by a6_baseline.py + a6_train.py final, copied
into one directory):
  config.json, model.safetensors, tokenizer files   <- DistilBERT (a6_train.py final)
  baseline_model.joblib                              <- TF-IDF+LR (a6_baseline.py)

torch/transformers/sklearn are imported lazily, so the backend still starts in stub mode
without them. Input is English clause text (both local models were trained on English
`normalized_clause`; Gemini tolerates either, but production text is pre-normalised anyway).

A6 predicts risk_level only. risk_reason and consequence (the "why" and "if you don't comply"
text shown in the app) are still produced by stubs.assess_risk / risk_explainer.py - see pipeline.py.

Note for future contributors: this module looks like clause_classifier.py/simplifier.py (same
model_dir()/load()/_state/_lock shape) but is NOT a drop-in peer - it's the only one of the three
that makes a network call (Gemini) in the user's wait path, with its own retry/timeout/fallback
logic those two don't need. Don't assume changes that are safe there (e.g. dropping the lazy-import
guard, or how `load()`'s failure is handled) are safe here too.
"""
from __future__ import annotations

import json
import logging
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Dict, List, Optional

import httpx

from app.config import settings

log = logging.getLogger("nyaya.risk_classifier")

MAX_LEN = 256  # must match training
_DEFAULT_DIR = Path(__file__).resolve().parents[2] / "models" / "risk_classifier"  # backend/models/risk_classifier
_RUBRIC_DIR = Path(__file__).resolve().parents[1] / "data" / "risk_rubric"
_lock = threading.Lock()
_state: dict = {}

GEMINI_LABELS = {"safe", "caution", "risky"}
_CONFIDENCE_MAP = {"high": 0.9, "medium": 0.7, "low": 0.5}
_GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


def model_dir() -> Path:
    d = Path(settings.risk_model_dir) if settings.risk_model_dir else _DEFAULT_DIR
    if not (d / "config.json").exists():
        raise FileNotFoundError(
            f"Risk classifier model not found in {d}. Copy the a6_outputs/model folder there "
            "or set NYAYA_RISK_MODEL_DIR."
        )
    if not (d / "baseline_model.joblib").exists():
        raise FileNotFoundError(
            f"Risk classifier baseline not found in {d}/baseline_model.joblib. Copy it from "
            "a6_outputs/baseline_model.joblib (written by a6_baseline.py) alongside the DistilBERT model."
        )
    return d


def load() -> None:
    """Load once. Call at server start in real mode so a missing model fails loudly, not on the first upload."""
    if "model" in _state:
        return
    with _lock:
        if "model" in _state:
            return
        import joblib
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        d = model_dir()
        tok = AutoTokenizer.from_pretrained(d)
        model = AutoModelForSequenceClassification.from_pretrained(d)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model.to(device).eval()
        baseline = joblib.load(d / "baseline_model.joblib")
        _state.update(tok=tok, model=model, device=device, torch=torch, baseline=baseline)
        log.info("risk classifier (DistilBERT + baseline ensemble, Gemini-primary) loaded from %s on %s", d, device)


def _baseline_predict(texts: List[str]):
    """Returns (labels, risky_probabilities) - the latter only used when the baseline is the one
    overriding the final label to "risky" (see classify_with_scores), so the reported confidence
    reflects whichever model actually drove that decision instead of DistilBERT's own, unrelated,
    probability for a label it didn't pick."""
    from scipy.sparse import hstack

    b = _state["baseline"]
    X = hstack([b["word_vectorizer"].transform(texts), b["char_vectorizer"].transform(texts)]).tocsr()
    proba = b["classifier"].predict_proba(X)
    classes = list(b["classifier"].classes_)
    risky_col = classes.index("risky")
    labels = [classes[i] for i in proba.argmax(axis=1)]
    return labels, proba[:, risky_col]


# --------------------------------------------------------------------------------------------
# Gemini primary path
# --------------------------------------------------------------------------------------------

_rubric_lock = threading.Lock()
_rubric_state: dict = {}
_gemini_client: Optional[httpx.Client] = None
_gemini_client_lock = threading.Lock()


def _load_rubric_prompt() -> tuple[str, str]:
    """Builds (system_instruction, fewshot_block) once from this file's rubric/example copy."""
    if "system" in _rubric_state:
        return _rubric_state["system"], _rubric_state["fewshot_block"]
    with _rubric_lock:
        if "system" in _rubric_state:
            return _rubric_state["system"], _rubric_state["fewshot_block"]
        rubric = json.loads((_RUBRIC_DIR / "rubric.json").read_text(encoding="utf-8"))
        fewshot = json.loads((_RUBRIC_DIR / "fewshot_examples.json").read_text(encoding="utf-8"))["examples"]

        lines = [
            "You label clauses from Indian (Gujarat) residential rental agreements for a tenant-protection app.",
            f"Perspective: {rubric['perspective']}",
            "",
            "RISK LABELS:",
            *[f"- {k}: {v}" for k, v in rubric["labels"].items()],
            "",
            "NORMS observed in real agreements (what 'normal' means):",
            *[f"- {k}: {v}" for k, v in rubric["norms"].items()],
            "",
            "GENERAL RULES (apply to every category):",
            *[f"- {r}" for r in rubric["general_rules"]],
            "- Judge risk by what the clause actually DOES. If a clause from one category contains a "
            "consequence covered by another category's rule (e.g. a rent clause that allows immediate "
            "eviction), apply that rule too.",
            "",
            "CATEGORY RUBRIC (tenant's view):",
        ]
        for cat, rules in rubric["categories"].items():
            parts = [f"{lvl.upper()}: {txt}" for lvl, txt in rules.items() if txt]
            lines.append(f"- {cat}: " + " | ".join(parts))
        lines += [
            "", "The clause_type is given as input - use it to pick the rubric row.",
            "",
            'OUTPUT: one JSON object, keys in this order: "reasoning" (one short sentence naming the '
            'rubric rule applied), "risk_level" ("safe"|"caution"|"risky"), "risk_reason" (one short '
            "sentence for the tenant explaining WHY this risk_level was chosen - this is shown in the "
            'app under "Why we flagged it"), "consequence" (one short sentence: what happens to the '
            'tenant in practice if they don\'t comply with / this clause is enforced as written - shown '
            'under "If you don\'t comply"), "confidence" ("high"|"medium"|"low"). Return ONLY the JSON '
            "object, no markdown fences, no extra text.",
        ]
        system = "\n".join(lines)

        parts = ["Here are solved examples. Follow their format and strictness exactly.\n"]
        for i, ex in enumerate(fewshot, 1):
            out = ex["output"]
            example_out = {"reasoning": out["reasoning"], "risk_level": out["risk_level"],
                            "risk_reason": out["risk_reason"], "consequence": out["consequence"],
                            "confidence": out["confidence"]}
            parts.append(f"### EXAMPLE {i}\nclause_type: {ex['clause_type']}\nclause: {ex['original_clause']}\n"
                         f"OUTPUT\n{json.dumps(example_out, ensure_ascii=False)}\n")
        fewshot_block = "\n".join(parts)

        _rubric_state.update(system=system, fewshot_block=fewshot_block)
        return system, fewshot_block


def _gemini_http() -> httpx.Client:
    global _gemini_client
    if _gemini_client is None:
        with _gemini_client_lock:
            if _gemini_client is None:
                _gemini_client = httpx.Client(timeout=15.0, limits=httpx.Limits(max_keepalive_connections=5))
    return _gemini_client


def _gemini_classify_one(text: str, clause_type: Optional[str]) -> Optional[Dict]:
    """One Gemini call for one clause. Returns {"label", "confidence", "risk_reason", "consequence"}
    or None on ANY failure - caller falls back to the local DistilBERT+TF-IDF ensemble for the label,
    and to the generic "not available" placeholder for risk_reason/consequence (see pipeline.py).

    Up to 3 attempts (2 retries) on a transient (429/5xx/network/bad-output) error, with a short
    growing backoff (1s, 2s) - observed gemini-3.5-flash-lite return bursts of 2-3 consecutive 503s
    in testing, so 1 retry was not always enough. Still bounded (not long exponential backoff like
    an offline batch job) since this runs in the user's wait path."""
    key = (settings.gemini_api_key or "").strip()
    if not key:
        return None
    system, fewshot_block = _load_rubric_prompt()
    user = f"{fewshot_block}\n### NOW LABEL THIS CLAUSE\nclause_type: {clause_type or 'other'}\nclause: {text}\nOUTPUT"
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
        "generationConfig": {"temperature": 0.0, "maxOutputTokens": 512, "responseMimeType": "application/json"},
    }
    url = _GEMINI_URL.format(model=settings.risk_gemini_model)
    snippet = text[:60].replace("\n", " ")
    max_attempts = 3
    for attempt in range(max_attempts):
        last = attempt == max_attempts - 1
        try:
            r = _gemini_http().post(url, headers={"x-goog-api-key": key}, json=body, timeout=15.0)
        except httpx.HTTPError as e:
            if last:
                log.warning("gemini risk call failed (network, giving up) clause=%r: %s", snippet, e)
                return None
            log.info("gemini risk call failed (network, retrying) clause=%r: %s", snippet, e)
            time.sleep(1.0 * (attempt + 1))
            continue
        if r.status_code >= 400:
            if r.status_code in (429, 500, 502, 503) and not last:
                log.info("gemini risk call HTTP %d (retrying) clause=%r", r.status_code, snippet)
                time.sleep(1.0 * (attempt + 1))
                continue
            log.warning("gemini risk call HTTP %d (giving up) clause=%r", r.status_code, snippet)
            return None
        try:
            parts = r.json()["candidates"][0]["content"]["parts"]
            raw = "".join(p.get("text", "") for p in parts)
            data = json.loads(re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip()))
            label = data.get("risk_level")
            if label not in GEMINI_LABELS:
                raise ValueError(f"missing/invalid risk_level in {data!r}")
            risk_reason = str(data.get("risk_reason") or "").strip() or None
            consequence = str(data.get("consequence") or "").strip() or None
            return {"label": label, "confidence": _CONFIDENCE_MAP.get(data.get("confidence"), 0.7),
                    "risk_reason": risk_reason, "consequence": consequence}
        except (KeyError, IndexError, ValueError, json.JSONDecodeError) as e:
            # Most often a response truncated by maxOutputTokens (incomplete JSON) or a safety-filter
            # block (no candidates/parts) - usually one-off, so worth the same retries as a 5xx.
            if not last:
                log.info("gemini risk call bad output (retrying) clause=%r: %s", snippet, e)
                time.sleep(1.0 * (attempt + 1))
                continue
            log.warning("gemini risk call bad output (giving up) clause=%r: %s", snippet, e)
            return None
    return None


def _gemini_classify_batch(texts: List[str], clause_types: List[Optional[str]]) -> List[Optional[Dict]]:
    if not (settings.gemini_api_key or "").strip():
        return [None] * len(texts)
    results: List[Optional[Dict]] = [None] * len(texts)
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(_gemini_classify_one, t, ct): i
                   for i, (t, ct) in enumerate(zip(texts, clause_types))}
        for fut in as_completed(futures):
            i = futures[fut]
            try:
                results[i] = fut.result()
            except Exception:  # noqa: BLE001 - one bad clause must not break the whole document
                log.warning("gemini risk classification failed for clause %d, falling back to ensemble", i)
                results[i] = None
    return results


# --------------------------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------------------------

def classify_with_scores(texts: List[str], clause_types: Optional[List[str]] = None,
                          top_k: int = 3, batch_size: int = 16) -> List[Dict]:
    """One dict per input: {"label", "confidence", "top3", "ensemble", "risk_reason", "consequence"}.

    "label"/"confidence" reflect Gemini's call when available, else the local OR-ensemble's;
    "top3" is always DistilBERT's own distribution (so the app can still show its full confidence
    breakdown); "ensemble" records what each member said, for debugging/audit. "risk_reason"/
    "consequence" are Gemini's own one-sentence explanations when it succeeded, else None - see
    pipeline.py for how the risky-clause fallback placeholder uses (or doesn't need) these.
    """
    load()
    tok, model, device, torch = _state["tok"], _state["model"], _state["device"], _state["torch"]
    id2label = model.config.id2label
    clean_texts = [t if isinstance(t, str) and t.strip() else " " for t in texts]
    types: List[Optional[str]] = list(clause_types) if clause_types is not None else [None] * len(texts)
    baseline_labels, baseline_risky_proba = _baseline_predict(clean_texts)
    gemini_results = _gemini_classify_batch(clean_texts, types)

    out: List[Dict] = []
    for i in range(0, len(texts), batch_size):
        chunk = clean_texts[i:i + batch_size]
        # see clause_classifier.py - BertTokenizer + DistilBERT means token_type_ids must be suppressed
        enc = tok(chunk, truncation=True, max_length=MAX_LEN, padding=True, return_tensors="pt",
                  return_token_type_ids=False)
        enc = {k: v.to(device) for k, v in enc.items()}
        with torch.no_grad():
            probs = torch.softmax(model(**enc).logits, dim=-1).cpu()
        for j, row in enumerate(probs):
            g = i + j
            p, idx = row.topk(min(top_k, probs.shape[-1]))
            top = [{"label": id2label[int(k)], "confidence": round(float(q), 4)} for q, k in zip(p, idx)]
            distilbert_label = top[0]["label"]
            baseline_label = baseline_labels[g]
            gem = gemini_results[g]

            if gem is not None:
                label, confidence = gem["label"], gem["confidence"]
            elif distilbert_label == "risky":
                label, confidence = "risky", top[0]["confidence"]
            elif baseline_label == "risky":
                # Baseline is the one flagging risk here - report *its* confidence, not DistilBERT's
                # (low, since it didn't pick "risky") unrelated probability for a label it didn't choose.
                label, confidence = "risky", round(float(baseline_risky_proba[g]), 4)
            else:
                label = distilbert_label
                confidence = next((t["confidence"] for t in top if t["label"] == label), top[0]["confidence"])

            out.append({
                "label": label,
                "confidence": confidence,
                "top3": top,
                "ensemble": {"baseline": baseline_label, "distilbert": distilbert_label,
                             "gemini": gem["label"] if gem else None},
                "risk_reason": gem["risk_reason"] if gem else None,
                "consequence": gem["consequence"] if gem else None,
            })
    return out


def classify_texts(texts: List[str], clause_types: Optional[List[str]] = None) -> List[str]:
    return [r["label"] for r in classify_with_scores(texts, clause_types=clause_types)]


def assess_risk_level(text: str, clause_type: Optional[str] = None) -> str:
    """Same return shape as stubs.assess_risk()'s first element (risk_level only)."""
    return classify_texts([text], clause_types=[clause_type])[0]
