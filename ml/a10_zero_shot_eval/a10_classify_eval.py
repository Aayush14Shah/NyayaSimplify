"""A10 (part 1): zero-shot clause-type classification via Gemini, compared against A5's
fine-tuned DistilBERT classifier on the same held-out test split (73 rows).

Zero-shot, deliberately NOT few-shot: the prompt gives the 16 candidate labels and a one-line
description of each (a classifier needs the label set to choose from) but no labeled example
clauses, unlike A2's few-shot labeling pipeline (ml/A2_labeling/prompt_builder.py) that produced
this dataset's own ground truth. This is the comparison the Module Priority Guide (A10) asks for:
a general LLM given the bare task vs. a model fine-tuned on hundreds of labeled examples.

Model choice (flagged to and confirmed by the user 2026-11-20): Gemini, for consistency with the
rest of this project's LLM wiring (A2, A6's gemini eval) and because it's already configured here
-- not Claude/GPT as the Module Priority Guide literally names. Caveat worth keeping in the
report: the dataset's own labels were produced by Gemini few-shot + human review (A2), so this
zero-shot pass is not from a fully independent model family the way Claude/GPT would be. Report
the result honestly regardless.

Uses the now-fixed ml/A2_labeling/config.py + gemini_client.py directly (config.py's pydantic-
Settings-copy bug, noted in a6_gemini_eval.py's docstring, was repaired separately before this
script was written).

None of A2's 9 few-shot example rows fall in the test split (verified: all 9 are split=="train"),
so no extra exclusion logic is needed here -- the test-split filter already keeps this fair.

Usage:
  python a10_classify_eval.py                 # full 73-row test split
  python a10_classify_eval.py --limit 10       # smoke test, no need to burn the full quota
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import pandas as pd
from sklearn.metrics import classification_report, confusion_matrix, f1_score, accuracy_score

A2_DIR = Path(__file__).resolve().parents[1] / "A2_labeling"
sys.path.insert(0, str(A2_DIR))
import config  # noqa: E402  (ml/A2_labeling/config.py)
from gemini_client import GeminiClient  # noqa: E402

# A10 gets its own quota-isolated key (ml/.env's GEMINI_API_KEY_A10) so it doesn't compete with
# A2/A6's usage of GEMINI_API_KEY -- falls back to the shared key if GEMINI_API_KEY_A10 is unset.
import os  # noqa: E402
if os.environ.get("GEMINI_API_KEY_A10"):
    config.API_KEY = os.environ["GEMINI_API_KEY_A10"]

DATASET_CSV = Path(__file__).resolve().parents[1] / "A2_labeling" / "exports" / "rental_dataset_labeled_v2.csv"
A5_TEST_PREDICTIONS_CSV = Path(__file__).resolve().parents[1] / "a5_clause_classifier" / "a5_outputs" / "test_predictions.csv"
OUT_DIR = Path(__file__).resolve().parent / "a10_outputs"

# Same 16-class taxonomy as backend/app/schemas.py's ClauseType, in that order.
CLASS_DEFS = {
    "rent_payment": "the amount, due date, payment method, or late fee for rent",
    "security_deposit": "the deposit amount, when/how it is refunded, or deductions from it",
    "termination": "ending the lease early, or for breach of its terms",
    "maintenance": "who is responsible for repairs and general upkeep of the property",
    "penalty_and_damages": "fines, penalties, or damages owed for breaking a term of the lease",
    "utilities": "electricity, water, gas, or other utility bills",
    "subletting_and_assignment": "subletting, assigning, or transferring the tenancy to someone else",
    "notice_period": "how much advance notice either party must give before an action",
    "inspection": "the landlord's right to enter or inspect the property",
    "alterations_and_fixtures": "making changes, renovations, or installing fixtures in the property",
    "taxes_and_charges": "property tax, society maintenance, or other statutory charges",
    "dispute_resolution": "how disagreements are resolved -- arbitration, courts, jurisdiction",
    "lease_term": "the start/end date or overall duration of the lease",
    "permitted_use_and_occupancy": "how the property may be used and who may occupy it",
    "renewal_option": "renewing or extending the lease after its term ends",
    "other": "anything that does not fit the categories above, e.g. preamble, parties, definitions, signatures",
}
CLASSES = list(CLASS_DEFS.keys())

SYSTEM_PROMPT = (
    "You are classifying a single clause from a residential rental agreement into exactly one "
    "of the following clause types. You are given no example clauses -- use only the label "
    "descriptions below and your own understanding of rental agreements.\n\n"
    + "\n".join(f"- {name}: {desc}" for name, desc in CLASS_DEFS.items())
    + "\n\nRespond with strict JSON only, no other text: "
      '{"clause_type": "<exactly one label from the list above>"}'
)


def build_user_prompt(clause_text: str) -> str:
    return f'Clause:\n"""{clause_text}"""\n\nWhich clause type is this?'


def load_test_split() -> pd.DataFrame:
    df = pd.read_csv(DATASET_CSV, dtype=str, keep_default_na=False)
    df = df[df["split"] == "test"].copy()
    df["clause_text"] = df["normalized_clause"].where(df["normalized_clause"] != "", df["original_clause"])
    return df


def classify_all(df: pd.DataFrame) -> pd.DataFrame:
    client = GeminiClient()
    rows = []
    t0 = time.time()
    for i, (_, row) in enumerate(df.iterrows(), 1):
        prompt = build_user_prompt(row["clause_text"])
        try:
            out = client.generate_json(SYSTEM_PROMPT, prompt, temperature=0.0, model=config.MODEL)
            pred = out.get("clause_type")
            if pred not in CLASSES:
                pred, err = None, f"unrecognized label: {pred!r}"
            else:
                err = ""
        except Exception as e:  # noqa: BLE001 - log and continue, one bad row shouldn't kill the run
            pred, err = None, str(e)[:200]
        rows.append({
            "clause_id": row["clause_id"], "final_clause_type": row["final_clause_type"],
            "gemini_zero_shot_pred": pred, "error": err,
        })
        if i % 10 == 0 or i == len(df):
            print(f"[classify] {i}/{len(df)} ({client.calls} calls, {time.time() - t0:.0f}s elapsed)")
    return pd.DataFrame(rows)


def report_metrics(y_true, y_pred, title: str) -> dict:
    print(f"\n=== {title} (n={len(y_true)}) ===")
    print(classification_report(y_true, y_pred, labels=CLASSES, zero_division=0))
    acc = accuracy_score(y_true, y_pred)
    macro_f1 = f1_score(y_true, y_pred, labels=CLASSES, average="macro", zero_division=0)
    print(f"accuracy: {acc:.3f}  macro-F1: {macro_f1:.3f}")
    cm = confusion_matrix(y_true, y_pred, labels=CLASSES)
    return {"acc": acc, "macro_f1": macro_f1, "confusion_matrix": cm.tolist(), "classes": CLASSES}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="cap rows processed, for a cheap smoke test")
    args = ap.parse_args()

    df = load_test_split()
    if args.limit:
        df = df.head(args.limit)
    print(f"Zero-shot classifying {len(df)} test-split clauses with Gemini ({config.MODEL})")

    preds = classify_all(df)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    preds_path = OUT_DIR / "classify_predictions.csv"
    preds.to_csv(preds_path, index=False)
    print(f"\nSaved per-row predictions to {preds_path}")

    valid = preds[preds["gemini_zero_shot_pred"].notna()]
    n_failed = len(preds) - len(valid)
    if n_failed:
        print(f"\n{n_failed} row(s) failed to produce a valid label (see 'error' column)")

    gemini_metrics = report_metrics(valid["final_clause_type"], valid["gemini_zero_shot_pred"],
                                     "Gemini zero-shot vs ground truth")

    a5 = pd.read_csv(A5_TEST_PREDICTIONS_CSV, dtype=str)
    merged = valid.merge(a5[["clause_id", "pred"]].rename(columns={"pred": "a5_pred"}),
                          on="clause_id", how="inner")
    a5_metrics = report_metrics(merged["final_clause_type"], merged["a5_pred"],
                                 "A5 DistilBERT (fine-tuned) -- same rows")

    agree = (merged["gemini_zero_shot_pred"] == merged["a5_pred"]).mean()
    print(f"\nGemini zero-shot vs A5 prediction agreement: {agree:.1%} (n={len(merged)})")
    winner = "A5 (fine-tuned)" if a5_metrics["macro_f1"] > gemini_metrics["macro_f1"] else "Gemini (zero-shot)"
    print(f"Higher macro-F1 on this comparison: {winner}")

    results = {
        "n_test_rows": len(df), "n_compared": len(merged),
        "gemini_zero_shot": gemini_metrics, "a5_finetuned": a5_metrics,
        "agreement_rate": agree,
    }
    results_path = OUT_DIR / "classify_results.json"
    results_path.write_text(json.dumps(results, indent=2))
    print(f"Saved metrics to {results_path}")


if __name__ == "__main__":
    main()
