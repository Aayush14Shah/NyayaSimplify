"""Zero/few-shot Gemini risk-level classifier, evaluated against ground truth and against A6's
own DistilBERT+TF-IDF ensemble - this is the step-1 investigation for why A6 never predicts
"risky" (only 24 train / 4 test examples of that class - see risk_classifier.py's docstring).

Reuses the exact rubric + few-shot examples + "vote" prompt (risk_level + one-line reasoning
only, no clause_type/simplification fields) that ml/A2_labeling/prompt_builder.py already builds
for A2's self-consistency voting - this keeps Gemini's notion of "risky" consistent with how the
dataset's own labels were produced.

NOT reusing ml/A2_labeling/gemini_client.py or its `config` module directly: that config.py is
currently broken (it's an accidental copy of an early backend/app/config.py - compare the two files -
missing every field gemini_client.py and prompt_builder.py's load_rubric/load_fewshot need, e.g.
API_KEY, RUBRIC_JSON, FEWSHOT_JSON, MODEL). Flagged separately; not fixed here to stay in scope.
This script carries its own tiny pacing/retry wrapper instead, and loads rubric/few-shot by path.

Env vars read from ml/.env (same names A2 already uses there): GEMINI_API_KEY (required),
GEMINI_MODEL (model id), GEMINI_RPM (requests/minute, default 12).

Usage:
  python a6_gemini_eval.py --test-only          # 73 test rows only - fair head-to-head vs A6 ensemble
  python a6_gemini_eval.py --full                # all 457 rows - best statistical power on "risky"
  python a6_gemini_eval.py --full --limit 20     # smoke-test on first 20 rows, no API key spend beyond that
"""
from __future__ import annotations

import argparse
import json
import os
import random
import re
import sys
import time
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from sklearn.metrics import classification_report, confusion_matrix, f1_score

A2_DIR = Path(__file__).resolve().parents[1] / "A2_labeling"
sys.path.insert(0, str(A2_DIR))
import prompt_builder as pb  # noqa: E402  (ml/A2_labeling/prompt_builder.py)

DATASET_CSV = Path(__file__).resolve().parents[1] / "A2_labeling" / "exports" / "rental_dataset_labeled_v2.csv"
TEST_PREDICTIONS_CSV = Path(__file__).resolve().parent / "a6_outputs" / "test_predictions.csv"
OUT_DIR = Path(__file__).resolve().parent / "a6_outputs" / "gemini_eval"

load_dotenv(A2_DIR.parent / ".env")
API_KEY = os.environ.get("GEMINI_API_KEY")
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
RPM = int(os.environ.get("GEMINI_RPM", "12"))

LABELS = ["safe", "caution", "risky"]


class GeminiVoter:
    """Minimal pacing+retry wrapper - same shape as A2_labeling/gemini_client.py's GeminiClient,
    without depending on its broken `config` module."""

    def __init__(self):
        if not API_KEY:
            raise SystemExit("GEMINI_API_KEY missing - set it in ml/.env")
        from google import genai
        self.genai = genai
        self.client = genai.Client(api_key=API_KEY)
        self.min_gap = 60.0 / max(RPM, 1)
        self._last = 0.0
        self.calls = 0

    def _pace(self):
        wait = self.min_gap - (time.time() - self._last)
        if wait > 0:
            time.sleep(wait)
        self._last = time.time()

    def ask(self, system: str, prompt: str, max_retries: int = 4) -> dict:
        from google.genai import types, errors
        for attempt in range(max_retries + 1):
            self._pace()
            try:
                self.calls += 1
                resp = self.client.models.generate_content(
                    model=MODEL, contents=prompt,
                    config=types.GenerateContentConfig(system_instruction=system, temperature=0.0,
                                                        response_mime_type="application/json"))
                return _parse_json(resp.text or "")
            except errors.APIError as e:
                retryable = e.code == 429 or (e.code or 0) >= 500
                if not retryable or attempt == max_retries:
                    raise
                delay = min(2 ** (attempt + 1), 60) + random.uniform(0, 1)
                print(f"    API {e.code}: retrying in {delay:.0f}s", file=sys.stderr)
                time.sleep(delay)
            except (json.JSONDecodeError, ValueError) as e:
                if attempt == max_retries:
                    raise
                print(f"    bad JSON ({e}), retrying", file=sys.stderr)


def _parse_json(text: str) -> dict:
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    return json.loads(t)


def load_dataset() -> pd.DataFrame:
    df = pd.read_csv(DATASET_CSV, dtype=str, keep_default_na=False)
    df = df[df["final_risk_level"].isin(LABELS)].copy()
    return df


def row_to_dict(row: pd.Series) -> dict:
    return {
        "original_clause": row["normalized_clause"] or row["original_clause"],
        "mapped_clause_type": row["mapped_clause_type"],
        "language": row["language"],
        "furnished_status": row["furnished_status"],
        "rent_amount": row["rent_amount"],
        "deposit_amount": row["deposit_amount"],
        "notice_period": row["notice_period"],
    }


def run_eval(subset: pd.DataFrame, rows_by_id: dict, rubric: dict, fewshot: list, label_tag: str) -> pd.DataFrame:
    voter = GeminiVoter()
    sys_prompt = pb.build_system_instruction(rubric, mode="vote")
    results = []
    t0 = time.time()
    for i, (_, row) in enumerate(subset.iterrows(), 1):
        row_d = row_to_dict(row)
        user_prompt = pb.build_user_prompt(row_d, fewshot, rows_by_id, mode="vote")
        try:
            out = voter.ask(sys_prompt, user_prompt)
            pred, reasoning, err = out.get("risk_level"), out.get("reasoning", ""), ""
        except Exception as e:  # noqa: BLE001 - log and continue, don't lose the whole run over one row
            pred, reasoning, err = None, "", str(e)[:200]
        results.append({
            "clause_id": row["clause_id"], "final_risk_level": row["final_risk_level"],
            "gemini_pred": pred, "gemini_reasoning": reasoning, "error": err,
        })
        if i % 10 == 0 or i == len(subset):
            print(f"[{label_tag}] {i}/{len(subset)} ({voter.calls} calls, {time.time()-t0:.0f}s elapsed)")
    return pd.DataFrame(results)


def report_metrics(df: pd.DataFrame, true_col: str, pred_col: str, title: str):
    valid = df[df[pred_col].isin(LABELS)]
    n_failed = len(df) - len(valid)
    print(f"\n=== {title} (n={len(valid)}{f', {n_failed} failed to parse' if n_failed else ''}) ===")
    print(classification_report(valid[true_col], valid[pred_col], labels=LABELS, zero_division=0))
    print(f"macro-F1: {f1_score(valid[true_col], valid[pred_col], labels=LABELS, average='macro', zero_division=0):.3f}")
    cm = confusion_matrix(valid[true_col], valid[pred_col], labels=LABELS)
    print(f"confusion matrix (rows=true, cols=pred, order={LABELS}):\n{cm}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true", help="all 457 rows (best risky-class statistics)")
    ap.add_argument("--test-only", action="store_true", help="only the 73-row test split (fair vs A6 ensemble)")
    ap.add_argument("--limit", type=int, default=0, help="cap rows processed, for a cheap smoke test")
    args = ap.parse_args()
    if not (args.full or args.test_only):
        ap.error("pass --full or --test-only")

    df = load_dataset()
    rows_by_id = {r["clause_id"]: r for _, r in df.iterrows()}
    rubric = json.loads((A2_DIR / "rubric.json").read_text(encoding="utf-8"))
    fewshot = json.loads((A2_DIR / "fewshot_examples.json").read_text(encoding="utf-8"))["examples"]

    subset = df[df["split"] == "test"].copy() if args.test_only else df.copy()
    if args.limit:
        subset = subset.head(args.limit)
    tag = "test-only" if args.test_only else "full"
    print(f"Running Gemini ({MODEL}) risk eval on {len(subset)} rows ({tag}), ~{RPM} req/min")

    out = run_eval(subset, rows_by_id, rubric, fewshot, tag)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"gemini_eval_{tag}.csv"
    out.to_csv(out_path, index=False)
    print(f"\nSaved per-row results to {out_path}")

    report_metrics(out, "final_risk_level", "gemini_pred", f"Gemini zero/few-shot vs ground truth ({tag})")

    if args.test_only or args.full:
        ens = pd.read_csv(TEST_PREDICTIONS_CSV, dtype=str)
        merged = out.merge(ens[["clause_id", "pred"]].rename(columns={"pred": "ensemble_pred"}),
                            on="clause_id", how="inner")
        if len(merged):
            report_metrics(merged, "final_risk_level", "ensemble_pred", "A6 DistilBERT+TF-IDF ensemble (same rows)")
            agree = (merged["gemini_pred"] == merged["ensemble_pred"]).mean()
            print(f"\nGemini vs ensemble agreement: {agree:.1%} (n={len(merged)})")
            misses = merged[(merged["ensemble_pred"] != "risky") & (merged["final_risk_level"] == "risky")]
            caught = misses[misses["gemini_pred"] == "risky"]
            print(f"Risky clauses the ensemble missed: {len(misses)}; of those, Gemini caught: {len(caught)}")
            if len(caught):
                print(caught[["clause_id", "ensemble_pred", "gemini_pred"]].to_string(index=False))


if __name__ == "__main__":
    main()
