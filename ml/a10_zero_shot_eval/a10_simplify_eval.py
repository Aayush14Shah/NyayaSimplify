"""A10 (part 2): zero-shot clause simplification via Gemini, compared against A7's fine-tuned
Flan-T5-base+LoRA simplifier on the same held-out test split (73 clauses x 3 reading levels).

Zero-shot: the prompt only names the target audience (teenager / adult / senior citizen) and a
couple of general constraints (don't invent facts, keep every number/date/amount exactly as
given). It does NOT reuse A2's internal style guide or any labeled example simplifications --
that would make this few-shot, defeating the comparison's point.

Metrics are computed with the *exact same functions* A7 itself uses (imported from
ml/a7_simplification/a7_train.py: eval_level, digit_preservation_rate, the shared rouge_scorer
instance) rather than reimplemented here, so the two models' numbers are directly comparable --
same ROUGE-L/FK/digit-preservation definitions, same reference column, same rows.

Model choice: Gemini, same reasoning and same caveat as a10_classify_eval.py's docstring (the
dataset's gold simplifications were themselves LLM-drafted by Gemini + human review in A2, so
this is not a fully independent-model-family baseline -- reported honestly regardless).

Usage:
  python a10_simplify_eval.py                 # full 73-row test split x 3 levels (219 calls)
  python a10_simplify_eval.py --limit 10       # smoke test on first 10 clauses
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

A2_DIR = Path(__file__).resolve().parents[1] / "A2_labeling"
A7_DIR = Path(__file__).resolve().parents[1] / "a7_simplification"
sys.path.insert(0, str(A2_DIR))
sys.path.insert(0, str(A7_DIR))
import config  # noqa: E402  (ml/A2_labeling/config.py)
from gemini_client import GeminiClient  # noqa: E402
from a7_train import eval_level, digit_preservation_rate, _rouge  # noqa: E402

# A10 gets its own quota-isolated key (ml/.env's GEMINI_API_KEY_A10) so it doesn't compete with
# A2/A6's usage of GEMINI_API_KEY -- falls back to the shared key if GEMINI_API_KEY_A10 is unset.
import os  # noqa: E402
if os.environ.get("GEMINI_API_KEY_A10"):
    config.API_KEY = os.environ["GEMINI_API_KEY_A10"]

DATASET_CSV = A2_DIR / "exports" / "rental_dataset_labeled_v2.csv"
A7_TEST_PREDICTIONS_CSV = A7_DIR / "a7_outputs" / "test_predictions.csv"
OUT_DIR = Path(__file__).resolve().parent / "a10_outputs"

LEVELS = ["teen", "adult", "senior"]
TARGET_COL = {lvl: f"final_level_{lvl}" for lvl in LEVELS}
AUDIENCE = {
    "teen": "a teenager with no legal background",
    "adult": "an adult with no legal background",
    "senior": "a senior citizen with no legal background",
}

SYSTEM_PROMPT_TMPL = (
    "Rewrite the given clause from a residential rental agreement in plain, simple language for "
    "{audience}. Rules:\n"
    "- Do not add any information that is not in the original clause.\n"
    "- Keep every number, date, amount, and duration exactly as given in the original.\n"
    "- Keep the rewrite to roughly one or two sentences.\n"
    'Respond with strict JSON only, no other text: {{"simplified": "<your rewrite>"}}'
)


def build_user_prompt(clause_text: str) -> str:
    return f'Clause:\n"""{clause_text}"""'


def load_test_split() -> pd.DataFrame:
    df = pd.read_csv(DATASET_CSV, encoding="utf-8-sig")
    df = df[df["split"] == "test"].copy()
    df["clause_text"] = df["normalized_clause"].where(df["normalized_clause"].astype(bool), df["original_clause"])
    return df


def simplify_all(df: pd.DataFrame) -> pd.DataFrame:
    client = GeminiClient()
    rows = []
    total = len(df) * len(LEVELS)
    t0 = time.time()
    i = 0
    for _, row in df.iterrows():
        for lvl in LEVELS:
            i += 1
            system = SYSTEM_PROMPT_TMPL.format(audience=AUDIENCE[lvl])
            prompt = build_user_prompt(row["clause_text"])
            try:
                out = client.generate_json(system, prompt, temperature=0.0, model=config.MODEL)
                pred, err = out.get("simplified", ""), ""
            except Exception as e:  # noqa: BLE001 - log and continue
                pred, err = "", str(e)[:200]
            rows.append({
                "clause_id": row["clause_id"], "level": lvl,
                "target": str(row[TARGET_COL[lvl]]), "pred": pred, "error": err,
            })
            if i % 15 == 0 or i == total:
                print(f"[simplify] {i}/{total} ({client.calls} calls, {time.time() - t0:.0f}s elapsed)")
    return pd.DataFrame(rows)


def metrics_for(df: pd.DataFrame, orig_lookup: dict) -> dict:
    """df: clause_id, level, target, pred (one row per clause x level)."""
    valid = df[df["pred"].astype(bool)]
    originals_all = [orig_lookup[c] for c in valid["clause_id"]]
    per_level = {}
    for lvl in LEVELS:
        mask = (valid["level"] == lvl).to_numpy()
        per_level[lvl] = eval_level(
            [o for o, m in zip(originals_all, mask) if m],
            valid.loc[mask, "target"].tolist(),
            valid.loc[mask, "pred"].tolist(),
        )
    overall_rouge_l = float(np.mean([_rouge.score(t, p)["rougeL"].fmeasure
                                      for t, p in zip(valid["target"], valid["pred"])]))
    return {"n": len(valid), "n_failed": len(df) - len(valid),
            "overall_rouge_l": overall_rouge_l, "per_level": per_level}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="cap clauses processed (x3 levels), for a smoke test")
    args = ap.parse_args()

    df = load_test_split()
    if args.limit:
        df = df.head(args.limit)
    print(f"Zero-shot simplifying {len(df)} test-split clauses x {len(LEVELS)} levels with Gemini ({config.MODEL})")

    orig_lookup = df.set_index("clause_id")["clause_text"].to_dict()

    preds = simplify_all(df)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    preds_path = OUT_DIR / "simplify_predictions.csv"
    preds.to_csv(preds_path, index=False)
    print(f"\nSaved per-row predictions to {preds_path}")

    gemini_metrics = metrics_for(preds, orig_lookup)

    a7 = pd.read_csv(A7_TEST_PREDICTIONS_CSV)
    a7 = a7[a7["clause_id"].isin(df["clause_id"])]
    a7_orig_lookup = pd.read_csv(DATASET_CSV, encoding="utf-8-sig").set_index("clause_id")["normalized_clause"].to_dict()
    a7_metrics = metrics_for(a7, a7_orig_lookup)

    def show(title: str, m: dict):
        failed_note = f", {m['n_failed']} failed" if m["n_failed"] else ""
        print(f"\n=== {title} (n={m['n']}{failed_note}) ===")
        print(f"overall ROUGE-L: {m['overall_rouge_l']:.3f}")
        for lvl, mv in m["per_level"].items():
            print(f"  {lvl:8s} fk_hyp={mv['mean_fk_hyp']:.2f} fk_ref={mv['mean_fk_ref']:.2f} "
                  f"rouge_l={mv['mean_rouge_l']:.3f} digit_preservation={mv['mean_digit_preservation']:.3f}")

    show("Gemini zero-shot", gemini_metrics)
    show("A7 Flan-T5+LoRA (fine-tuned) -- same rows", a7_metrics)

    winner = "A7 (fine-tuned)" if a7_metrics["overall_rouge_l"] > gemini_metrics["overall_rouge_l"] else "Gemini (zero-shot)"
    print(f"\nHigher overall ROUGE-L on this comparison: {winner}")

    results = {"gemini_zero_shot": gemini_metrics, "a7_finetuned": a7_metrics}
    results_path = OUT_DIR / "simplify_results.json"
    results_path.write_text(json.dumps(results, indent=2))
    print(f"Saved metrics to {results_path}")


if __name__ == "__main__":
    main()
