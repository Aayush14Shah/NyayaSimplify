"""A7 pre-training sanity check: does the existing ground-truth simplification
data actually show the ordering the Master Doc (Section 18) expects --
readability dropping from original_clause -> each simplified level, and
dropping further for level_teen than for level_adult / level_senior?

Read-only: computes Flesch-Kincaid Grade and SMOG Index over the full v2
dataset. No training, no model involved.
"""
import pandas as pd
import textstat

DATASET = "ml/A2_labeling/exports/rental_dataset_labeled_v2.csv"
COLUMNS = {
    "original": "original_clause",
    "teen": "final_level_teen",
    "adult": "final_level_adult",
    "senior": "final_level_senior",
}


def scores(text: str) -> tuple[float, float]:
    return textstat.flesch_kincaid_grade(text), textstat.smog_index(text)


def main() -> None:
    df = pd.read_csv(DATASET)

    rows = []
    for _, row in df.iterrows():
        entry = {"clause_id": row["clause_id"], "split": row["split"]}
        for label, col in COLUMNS.items():
            fk, smog = scores(str(row[col]))
            entry[f"{label}_fk"] = fk
            entry[f"{label}_smog"] = smog
        rows.append(entry)

    scored = pd.DataFrame(rows)

    print(f"n = {len(scored)}\n")
    print("Mean Flesch-Kincaid grade (lower = simpler):")
    for label in COLUMNS:
        print(f"  {label:8s} {scored[f'{label}_fk'].mean():.2f}")

    print("\nMean SMOG index (lower = simpler):")
    for label in COLUMNS:
        print(f"  {label:8s} {scored[f'{label}_smog'].mean():.2f}")

    print("\nShare of rows where simplified FK < original FK:")
    for label in ("teen", "adult", "senior"):
        share = (scored[f"{label}_fk"] < scored["original_fk"]).mean()
        print(f"  {label:8s} {share:.1%}")

    print("\nShare of rows where teen FK < adult FK, and teen FK < senior FK:")
    print(f"  teen < adult : {(scored['teen_fk'] < scored['adult_fk']).mean():.1%}")
    print(f"  teen < senior: {(scored['teen_fk'] < scored['senior_fk']).mean():.1%}")

    scored.to_csv("ml/a7_simplification/a7_readability_scores.csv", index=False)
    print("\nPer-row scores written to ml/a7_simplification/a7_readability_scores.csv")


if __name__ == "__main__":
    main()
