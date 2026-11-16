"""Recompute eval metrics on an already-saved *_predictions.csv (no retraining/regeneration) --
useful after a metric-definition fix (e.g. digit_preservation_rate's thousands-separator bug)
or to spot-check predictions some other way, without burning another GPU/CPU run.
"""
import argparse, json
import numpy as np, pandas as pd

from a7_train import LEVELS, eval_level, digit_preservation_rate, _rouge, TEXT


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("predictions_csv")
    ap.add_argument("--dataset-csv", default="../A2_labeling/exports/rental_dataset_labeled_v2.csv",
                     help="needed to look up the ORIGINAL (non-prefixed) clause text by clause_id")
    args = ap.parse_args()

    df = pd.read_csv(args.predictions_csv)
    orig_lookup = pd.read_csv(args.dataset_csv, encoding="utf-8-sig").set_index("clause_id")[TEXT].to_dict()
    originals = [orig_lookup[c] for c in df["clause_id"]]

    per_level = {}
    for lvl in LEVELS:
        mask = df["level"] == lvl
        per_level[lvl] = eval_level([o for o, m in zip(originals, mask) if m],
                                   df.loc[mask, "target"].tolist(),
                                   df.loc[mask, "pred"].tolist())
    overall = dict(overall_rouge_l=float(np.mean([_rouge.score(t, p)["rougeL"].fmeasure
                                                   for t, p in zip(df["target"], df["pred"])])),
                   per_level=per_level)
    print(json.dumps(overall, indent=2))

    # Also report what the REFERENCE (gold target) itself scores on digit-preservation, as a baseline --
    # the metric can only be trusted if the gold labels themselves score meaningfully above the model.
    ref_dpr = [digit_preservation_rate(o, t) for o, t in zip(originals, df["target"])]
    print(f"\nreference (gold target) mean digit-preservation: {np.mean(ref_dpr):.3f}  <- baseline/ceiling")


if __name__ == "__main__":
    main()
