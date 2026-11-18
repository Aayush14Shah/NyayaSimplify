"""
A6 real risk classifier: an OR-ensemble of two models, not just the fine-tuned DistilBERT alone.

Why an ensemble: on the held-out test set, DistilBERT trains worse than a simple TF-IDF+LR
baseline on every aggregate metric (severe overfitting - only 24 "risky" training rows against
a 66M-parameter model). But the two models miss *different* risky clauses, and a risky clause
silently labelled "safe" is the costliest mistake this module can make (see risky_to_safe_count
in ml/a6_risk_classifier/a6_train.py). Combining them - risky if EITHER says risky, else fall
back to DistilBERT's own call - cut risky-mislabelled-as-safe from 3/4 to 1/4 on test, at the
cost of slightly lower overall accuracy/macro-F1 than the baseline alone. See
ml/a6_risk_classifier/a6_ensemble.py for the comparison this rule was chosen from.

Model folder layout (written by a6_baseline.py + a6_train.py final, copied into one directory):
  config.json, model.safetensors, tokenizer files   <- DistilBERT (a6_train.py final)
  baseline_model.joblib                              <- TF-IDF+LR (a6_baseline.py)

torch/transformers/sklearn are imported lazily, so the backend still starts in stub mode
without them. Input is English clause text (both models were trained on English `normalized_clause`).

A6 predicts risk_level only. risk_reason and consequence (the "why" and "if you don't comply"
text shown in the app) are still produced by stubs.assess_risk until a later module generates
them for real - see pipeline.py.
"""
from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Dict, List

from app.config import settings

log = logging.getLogger("nyaya.risk_classifier")

MAX_LEN = 256  # must match training
_DEFAULT_DIR = Path(__file__).resolve().parents[2] / "models" / "risk_classifier"  # backend/models/risk_classifier
_lock = threading.Lock()
_state: dict = {}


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
        log.info("risk classifier (DistilBERT + baseline ensemble) loaded from %s on %s", d, device)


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


def classify_with_scores(texts: List[str], top_k: int = 3, batch_size: int = 16) -> List[Dict]:
    """One dict per input: {"label", "confidence", "top3": [{"label","confidence"}, ...]}.

    "label"/"confidence" reflect the ensemble decision; "top3" is always DistilBERT's own
    distribution (so the app can still show its full confidence breakdown); "ensemble" records
    what each half of the ensemble said, for debugging/audit.
    """
    load()
    tok, model, device, torch = _state["tok"], _state["model"], _state["device"], _state["torch"]
    id2label = model.config.id2label
    clean_texts = [t if isinstance(t, str) and t.strip() else " " for t in texts]
    baseline_labels, baseline_risky_proba = _baseline_predict(clean_texts)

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
            p, idx = row.topk(min(top_k, probs.shape[-1]))
            top = [{"label": id2label[int(k)], "confidence": round(float(q), 4)} for q, k in zip(p, idx)]
            distilbert_label = top[0]["label"]
            baseline_label = baseline_labels[i + j]

            if distilbert_label == "risky":
                label, confidence = "risky", top[0]["confidence"]
            elif baseline_label == "risky":
                # Baseline is the one flagging risk here - report *its* confidence, not DistilBERT's
                # (low, since it didn't pick "risky") unrelated probability for a label it didn't choose.
                label, confidence = "risky", round(float(baseline_risky_proba[i + j]), 4)
            else:
                label = distilbert_label
                confidence = next((t["confidence"] for t in top if t["label"] == label), top[0]["confidence"])

            out.append({
                "label": label,
                "confidence": confidence,
                "top3": top,
                "ensemble": {"baseline": baseline_label, "distilbert": distilbert_label},
            })
    return out


def classify_texts(texts: List[str]) -> List[str]:
    return [r["label"] for r in classify_with_scores(texts)]


def assess_risk_level(text: str) -> str:
    """Same return shape as stubs.assess_risk()'s first element (risk_level only)."""
    return classify_texts([text])[0]
