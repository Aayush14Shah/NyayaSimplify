"""A6 ensemble check: does combining the baseline (TF-IDF+LR) and the fine-tuned DistilBERT
catch more risky clauses than either alone?

Rule is fixed in advance (not fit on test - see claude/A5_code_review.md for why that discipline
matters): predicted label = "risky" if EITHER model says risky, else fall back to the baseline's
own prediction (the baseline is the stronger of the two on every other metric, see a6_outputs vs
a6_outputs_v1_overfit / this run's test_results.json).

Test is evaluated once for this ensemble, same as every other A6 run.
"""
import sys
import pandas as pd
from sklearn.metrics import accuracy_score, f1_score, cohen_kappa_score

from a6_baseline import fit_predict  # reuses the exact same baseline recipe, unmodified

CSV = sys.argv[1] if len(sys.argv) > 1 else "../A2_labeling/exports/rental_dataset_labeled_v2.csv"
DISTILBERT_PRED_CSV = sys.argv[2] if len(sys.argv) > 2 else "a6_outputs/test_predictions.csv"

df = pd.read_csv(CSV, encoding="utf-8-sig")
tr = df[df.split == "train"].reset_index(drop=True)
te = df[df.split == "test"].reset_index(drop=True)

baseline_pred = pd.Series(fit_predict(tr, te), index=te.index)
db = pd.read_csv(DISTILBERT_PRED_CSV)
assert (db["clause_id"].values == te["clause_id"].values).all(), "row order mismatch between csv and test_predictions"
distilbert_pred = db["pred"]

ensemble_pred = [
    "risky" if (b == "risky" or d == "risky") else d
    for b, d in zip(baseline_pred, distilbert_pred)
]

y = te["final_risk_level"]
for name, pred in [("baseline alone", baseline_pred), ("distilbert alone", distilbert_pred), ("OR-ensemble", ensemble_pred)]:
    acc = accuracy_score(y, pred)
    mf1 = f1_score(y, pred, average="macro")
    kappa = cohen_kappa_score(y, pred)
    risky_mask = (y == "risky").to_numpy()
    pred_arr = pd.Series(pred).to_numpy()
    risky_recall = (pred_arr[risky_mask] == "risky").mean() if risky_mask.sum() else float("nan")
    risky_to_safe = int(((pred_arr == "safe") & risky_mask).sum())
    print(f"{name:18s} acc {acc:.3f} / macro-F1 {mf1:.3f} / kappa {kappa:.3f} "
          f"/ risky recall {risky_recall:.2f} ({int((pred_arr[risky_mask]=='risky').sum())}/{int(risky_mask.sum())}) "
          f"/ risky->safe missed {risky_to_safe}")
