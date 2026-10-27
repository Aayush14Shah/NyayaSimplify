"""Merge cache/labels.jsonl into CSVs.

  python export_results.py            # exports/labeled_<prompt>.csv  (every row, all columns)
  python export_results.py --pilot    # also exports/pilot_review_<prompt>.csv (short sheet for reading)
"""
import argparse, csv, json
from collections import Counter

import config
import prompt_builder as pb

NEW_COLS = ["normalized_clause", "risk_level", "risk_reason", "consequence",
            "level_teen", "level_adult", "level_senior", "llm_clause_type", "category_agrees",
            "ambiguity_flag", "confidence", "reasoning", "risk_votes", "vote_agreement",
            "needs_review", "review_reason", "label_source", "is_fewshot_example",
            "prompt_version", "model", "reviewed", "review_notes"]


def latest_records() -> dict:
    """(clause_id, kind) -> newest record for the current prompt version."""
    recs = {}
    if config.CACHE_JSONL.exists():
        for line in config.CACHE_JSONL.read_text(encoding="utf-8").splitlines():
            if line.strip():
                r = json.loads(line)
                if r["prompt_version"] == config.PROMPT_VERSION:
                    recs[(r["clause_id"], r["kind"])] = r
    return recs


def fk_grade(text: str):
    try:
        import textstat
        return round(textstat.flesch_kincaid_grade(text), 1) if text else ""
    except ImportError:
        return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pilot", action="store_true")
    args = ap.parse_args()

    with open(config.DATA_CSV, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    base_cols = list(rows[0].keys())
    recs = latest_records()
    gold = {ex["clause_id"]: ex for ex in pb.load_fewshot()}
    stats = Counter()

    for r in rows:
        cid = r["clause_id"]
        for c in NEW_COLS:
            r.setdefault(c, "")
        r["reviewed"] = r["reviewed"] or "False"
        if cid in gold:                                   # hand-written gold example
            out = gold[cid]["output"]
            r.update({k: out.get(k, "") for k in ["normalized_clause", "risk_level", "risk_reason", "consequence",
                      "level_teen", "level_adult", "level_senior", "llm_clause_type",
                      "ambiguity_flag", "confidence", "reasoning"]})
            r.update(label_source="human_gold", is_fewshot_example="True", reviewed="True",
                     category_agrees="True", prompt_version="", model="")
            stats["gold"] += 1
            continue
        r["is_fewshot_example"] = "False"
        main_rec = recs.get((cid, "main"))
        if not main_rec:
            stats["not_labeled"] += 1
            continue
        if main_rec["status"] != "ok":
            r.update(label_source=main_rec["status"], needs_review="True",
                     review_reason=main_rec["status"], prompt_version=config.PROMPT_VERSION)
            stats[main_rec["status"]] += 1
            continue
        out = main_rec["output"]
        r.update({k: out.get(k) for k in ["risk_level", "risk_reason", "consequence", "level_teen",
                                          "level_adult", "level_senior", "llm_clause_type",
                                          "ambiguity_flag", "confidence", "reasoning"]})
        r["normalized_clause"] = (out.get("normalized_clause") or "") if r["language"].lower() != "english" \
            else r["original_clause"]
        agrees = out["llm_clause_type"] == r["mapped_clause_type"]
        votes = [out["risk_level"]] + [recs[(cid, k)]["output"]["risk_level"]
                                       for k in sorted(x for (c, x) in recs if c == cid and x.startswith("vote"))
                                       if recs[(cid, k)]["status"] == "ok"]
        top, n = Counter(votes).most_common(1)[0]
        reasons = []
        if r["split"] == "test":                       reasons.append("test_split")
        if len(votes) > 1 and n < len(votes):         reasons.append("vote_disagreement")
        if not agrees:                                 reasons.append("category_mismatch")
        if out["confidence"] == "low":                 reasons.append("low_confidence")
        if out["ambiguity_flag"]:                      reasons.append("ambiguous")
        if r["language"].lower() != "english":         reasons.append("translation_check")
        if not main_rec.get("reasoning_first", True):  reasons.append("reasoning_not_first")
        r.update(category_agrees=str(agrees), risk_votes="|".join(votes),
                 vote_agreement=f"{n} of {len(votes)}", needs_review=str(bool(reasons)),
                 review_reason=";".join(reasons), label_source="llm",
                 prompt_version=config.PROMPT_VERSION, model=main_rec.get("model", ""))
        stats["labeled"] += 1
        stats[f"risk_{out['risk_level']}"] += 1
        if reasons:
            stats["needs_review"] += 1

    config.EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = config.EXPORT_DIR / f"labeled_{config.PROMPT_VERSION}.csv"
    cols = base_cols + [c for c in NEW_COLS if c not in base_cols]
    with open(out_path, "w", encoding="utf-8-sig", newline="") as f:      # utf-8-sig: Excel shows Gujarati
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {out_path}")

    if args.pilot:
        ids = json.loads(config.PILOT_IDS.read_text())
        by = {r["clause_id"]: r for r in rows}
        sheet = config.EXPORT_DIR / f"pilot_review_{config.PROMPT_VERSION}.csv"
        pcols = ["clause_id", "mapped_clause_type", "language", "original_clause", "normalized_clause",
                 "risk_level", "risk_votes", "risk_reason", "consequence", "reasoning",
                 "level_teen", "level_adult", "level_senior",
                 "fk_original", "fk_teen", "fk_adult", "fk_senior",
                 "llm_clause_type", "category_agrees", "ambiguity_flag", "confidence", "review_reason",
                 "your_verdict (ok / fix)", "your_notes"]
        with open(sheet, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=pcols, extrasaction="ignore")
            w.writeheader()
            for cid in ids:
                r = dict(by[cid])
                src = r["normalized_clause"] or r["original_clause"]
                r.update(fk_original=fk_grade(src), fk_teen=fk_grade(r["level_teen"]),
                         fk_adult=fk_grade(r["level_adult"]), fk_senior=fk_grade(r["level_senior"]))
                w.writerow(r)
        print(f"wrote {sheet}")
    print(dict(stats))


if __name__ == "__main__":
    main()
