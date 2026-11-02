"""Merge your review answers into the final dataset and write the QA report.

  python merge_and_report.py                       # uses review/queue_<prompt>.csv (or .xlsx)
  python merge_and_report.py --review review/a.csv review/b.xlsx     # several files / formats
  python merge_and_report.py --strict              # exit with an error if the test split is not 100% reviewed

Writes
  exports/rental_dataset_labeled.csv     final dataset (train A5/A6/A7 on the final_* columns)
  exports/qa_report_<prompt>.md          agreement, accuracy, kappa, class balance, readability

Final label_source values
  human_gold       the 9 hand-written few-shot examples
  human_corrected  you said label_ok = no and gave the right risk level
  human_verified   you said label_ok = yes
  llm_silver       nobody looked at it (only possible for train rows); quality = the random-sample estimate
  blocked_pii / invalid / unlabeled   no usable label
"""
import argparse, csv, json, math, statistics, sys
from collections import Counter, defaultdict

import config
from schema import ClauseType, RiskLevel

LABELS = ["safe", "caution", "risky"]
TYPES = {t.value for t in ClauseType}
TEXT_MAP = {"fixed_risk_reason": "risk_reason", "fixed_consequence": "consequence",
            "fixed_level_teen": "level_teen", "fixed_level_adult": "level_adult",
            "fixed_level_senior": "level_senior"}
C_LABEL, C_TEXT = "label_ok (yes/no)", "text_ok (yes/no)"


# ------------------------------------------------------------------ reading files
def read_table(path) -> list[dict]:
    path = str(path)
    if path.lower().endswith(".xlsx"):
        import openpyxl
        ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
        it = ws.iter_rows(values_only=True)
        head = [str(h or "").strip() for h in next(it)]
        return [{h: ("" if v is None else str(v)).strip() for h, v in zip(head, row)}
                for row in it if any(v not in (None, "") for v in row)]
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [{(k or "").strip(): (v or "").strip() for k, v in r.items()} for r in csv.DictReader(f)]


def yn(v: str):
    v = (v or "").strip().lower()
    return v if v in ("yes", "no", "") else None            # None = invalid


# ------------------------------------------------------------------ small statistics
def wilson(k, n, z=1.96):
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def kappa(pairs, weighted=False):
    """Cohen's kappa between model label and final label. weighted=True -> quadratic weights (safe<caution<risky)."""
    n = len(pairs)
    if n == 0:
        return float("nan")
    idx = {l: i for i, l in enumerate(LABELS)}
    obs = [[0] * 3 for _ in range(3)]
    for a, b in pairs:
        obs[idx[a]][idx[b]] += 1
    rows = [sum(r) for r in obs]
    cols = [sum(obs[i][j] for i in range(3)) for j in range(3)]
    w = lambda i, j: ((i - j) ** 2 / 4) if weighted else (0 if i == j else 1)
    do = sum(w(i, j) * obs[i][j] for i in range(3) for j in range(3)) / n
    de = sum(w(i, j) * rows[i] * cols[j] for i in range(3) for j in range(3)) / (n * n)
    return 1.0 if de == 0 else 1 - do / de


def pct(k, n):
    return f"{100 * k / n:.0f}%" if n else "n/a"


def acc_line(name, rs):
    n = len(rs)
    k = sum(r["_machine"] == r["final_risk_level"] for r in rs)
    lo, hi = wilson(k, n)
    return f"| {name} | {n} | {k} | {pct(k, n)} | {100 * lo:.0f}% - {100 * hi:.0f}% |" if n else f"| {name} | 0 | - | - | - |"


def fk(text):
    try:
        import textstat
        return textstat.flesch_kincaid_grade(text) if text else None
    except Exception:                      # textstat missing, or its word list could not load
        return None


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--review", nargs="+")
    ap.add_argument("--strict", action="store_true")
    args = ap.parse_args()

    labeled_path = config.EXPORT_DIR / f"labeled_{config.PROMPT_VERSION}.csv"
    if not labeled_path.exists():
        sys.exit(f"{labeled_path} not found. Run:  python export_results.py")
    with open(labeled_path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    by = {r["clause_id"]: r for r in rows}

    paths = args.review or [p for p in (config.BASE_DIR / "review" / f"queue_{config.PROMPT_VERSION}{e}"
                                        for e in (".csv", ".xlsx", ".csv.xlsx")) if p.exists()]
    if not paths:
        sys.exit("No review file found. Pass one with --review PATH (expected review/queue_<prompt>.csv).")

    # ---------- read + validate every answer BEFORE changing anything
    answers, errors, warns = {}, [], []
    for p in paths:
        for i, a in enumerate(read_table(p), start=2):
            cid = a.get("clause_id", "")
            where = f"{p} line {i} ({cid})"
            if cid not in by:
                errors.append(f"{where}: clause_id not in {labeled_path.name}")
                continue
            if cid in answers:
                errors.append(f"{where}: appears twice")
                continue
            lab, txt = yn(a.get(C_LABEL)), yn(a.get(C_TEXT))
            cr, ct = a.get("correct_risk_level", "").lower(), a.get("correct_clause_type", "")
            if lab is None:
                errors.append(f"{where}: label_ok must be yes or no (found '{a.get(C_LABEL)}') - it is about the RISK LABEL only")
            if txt is None:
                errors.append(f"{where}: text_ok must be yes or no (found '{a.get(C_TEXT)}')")
            if cr and cr not in LABELS:
                errors.append(f"{where}: correct_risk_level '{cr}' is not safe/caution/risky")
            if ct and ct not in TYPES:
                errors.append(f"{where}: correct_clause_type '{ct}' is not one of the 16 types")
            machine = by[cid]["risk_level"]
            if lab == "no" and not cr:
                errors.append(f"{where}: label_ok = no but correct_risk_level is empty")
            if lab == "no" and cr == machine:
                errors.append(f"{where}: label_ok = no but correct_risk_level equals the model's label ({machine})")
            if lab == "yes" and cr:
                errors.append(f"{where}: label_ok = yes but correct_risk_level is filled - which is it?")
            fixed = {k: a.get(k, "") for k in TEXT_MAP if a.get(k, "")}
            if txt == "no" and not fixed:
                errors.append(f"{where}: text_ok = no but no fixed_* cell is filled")
            if txt == "yes" and fixed:
                errors.append(f"{where}: text_ok = yes but fixed_* cells are filled - which is it?")
            if lab == "" and (txt or cr or ct or fixed):
                warns.append(f"{where}: some answers given but label_ok is empty -> row treated as NOT reviewed")
            answers[cid] = dict(lab=lab, txt=txt, cr=cr, ct=ct, fixed=fixed, notes=a.get("review_notes", ""),
                                reasons=a.get("review_reason", ""), shown_label=a.get("risk_level", ""))
            if a.get("risk_level", "") and a["risk_level"] != machine:
                warns.append(f"{where}: sheet shows risk_level '{a['risk_level']}' but export has '{machine}' "
                             f"- labels were re-generated after the queue was built; check this row")
    if errors:
        print("REVIEW FILE PROBLEMS - nothing was written. Fix these and run again:\n")
        print("\n".join("  - " + e for e in errors[:60]))
        if len(errors) > 60:
            print(f"  ... and {len(errors) - 60} more")
        sys.exit(1)

    # ---------- build final rows
    rubric_version = json.loads(config.RUBRIC_JSON.read_text(encoding="utf-8")).get("rubric_version", "")
    final_rows = []
    for r in rows:
        cid = r["clause_id"]
        a = answers.get(cid)
        o = dict(r)
        o["llm_risk_level"] = r["risk_level"] if r["label_source"] == "llm" else ""
        o["rubric_version"] = rubric_version
        o["final_clause_type"] = r["mapped_clause_type"]
        o["review_reasons_seen"] = a["reasons"] if a else ""
        o["review_notes"] = a["notes"] if a else r.get("review_notes", "")
        for f in ("risk_level", "risk_reason", "consequence", "level_teen", "level_adult", "level_senior"):
            o["final_" + f] = r[f] if r["label_source"] in ("llm", "human_gold") else ""
        o["final_normalized_clause"] = r["normalized_clause"]
        src = r["label_source"]
        if src == "human_gold":
            o.update(label_source="human_gold", text_source="human_gold", reviewed="True")
        elif src == "llm":
            o.update(label_source="llm_silver", text_source="llm_unchecked", reviewed="False")
        elif src in ("invalid", "blocked_pii"):
            o.update(label_source=src, text_source="none", reviewed="False")
        else:
            o.update(label_source="unlabeled", text_source="none", reviewed="False")
        if a and a["lab"]:
            if a["lab"] == "no":
                o["final_risk_level"] = a["cr"]
                o["label_source"] = "human_corrected"
            else:
                o["label_source"] = "human_verified"
            o["reviewed"] = "True"
            if a["txt"] == "yes":
                o["text_source"] = "human_verified"
            elif a["txt"] == "no":
                o["text_source"] = "human_edited"
                for k, f in TEXT_MAP.items():
                    if k in a["fixed"]:
                        o["final_" + f] = a["fixed"][k]
        if a and a["ct"]:
            o["final_clause_type"] = a["ct"]
        o["_machine"] = r["risk_level"] if r["label_source"] == "llm" else ""
        o["_ans"] = a
        final_rows.append(o)

    # ---------- write final dataset
    drop = {"_machine", "_ans"}
    cols = [c for c in final_rows[0] if c not in drop]
    out_path = config.EXPORT_DIR / "rental_dataset_labeled.csv"
    with open(out_path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(final_rows)

    # ---------- statistics
    nonpilot = [o for o in final_rows if o["label_source"] != "human_gold"]
    reviewed = [o for o in nonpilot if o["reviewed"] == "True"]
    scored = [o for o in reviewed if o["_machine"] and o["final_risk_level"]]       # model label existed + human decided
    test = [o for o in nonpilot if o["split"] == "test"]
    test_unreviewed = [o for o in test if o["reviewed"] != "True"]
    sample = [o for o in scored if "random_sample" in (o["_ans"] or {}).get("reasons", "")]
    flagged_train = [o for o in scored if o["split"] == "train" and o not in sample]
    unreviewed_train = [o for o in nonpilot if o["split"] == "train" and o["reviewed"] != "True"
                        and o["label_source"] == "llm_silver"]

    L = []
    add = L.append
    add(f"# A2 labelling QA report - prompt `{config.PROMPT_VERSION}`, rubric `{rubric_version}`\n")
    add("## 1. Coverage\n")
    add("| label_source | train | test |\n|---|---|---|")
    for s in ["human_gold", "human_corrected", "human_verified", "llm_silver", "invalid", "blocked_pii", "unlabeled"]:
        a1 = sum(o["label_source"] == s and o["split"] == "train" for o in final_rows)
        a2 = sum(o["label_source"] == s and o["split"] == "test" for o in final_rows)
        if a1 or a2:
            add(f"| {s} | {a1} | {a2} |")
    add(f"\nTotal rows: {len(final_rows)}. Test rows reviewed: {len(test) - len(test_unreviewed)} of {len(test)}.\n")

    add("## 2. How accurate is the model's risk label?\n")
    add("Accuracy = share of rows where your final label equals the model's own label. "
        "The range is a 95% Wilson interval: with few rows it is wide, so read the range, not the single number.\n")
    add("| group | rows | model right | accuracy | 95% range |\n|---|---|---|---|---|")
    add(acc_line("TEST split (all reviewed)", [o for o in scored if o["split"] == "test"]))
    add(acc_line("Train, random sample of unflagged rows", sample))
    add(acc_line("Train, flagged rows", flagged_train))
    add(acc_line("All reviewed rows", scored))
    if sample:
        k = sum(o["_machine"] == o["final_risk_level"] for o in sample)
        lo, hi = wilson(k, len(sample))
        add(f"\n**Estimate for the {len(unreviewed_train)} train rows nobody read (`llm_silver`): "
            f"about {100 * k / len(sample):.0f}% correct (plausible range {100 * lo:.0f}% - {100 * hi:.0f}%).** "
            f"This is the number to quote in the report, because the sample was drawn blindly from rows no flag caught.\n")
    else:
        add("\nNo random-sample rows were reviewed, so the accuracy of the unreviewed `llm_silver` rows is UNKNOWN.\n")

    pairs = [(o["_machine"], o["final_risk_level"]) for o in scored]
    add("### Confusion matrix (rows = model, columns = your final label, all reviewed rows)\n")
    add("| model \\ final | safe | caution | risky |\n|---|---|---|---|")
    for m in LABELS:
        add(f"| **{m}** | " + " | ".join(str(sum(1 for a, b in pairs if a == m and b == f)) for f in LABELS) + " |")
    if pairs:
        add(f"\nCohen's kappa (model vs you): **{kappa(pairs):.2f}**; quadratic-weighted kappa "
            f"(counts safe-vs-risky as worse than safe-vs-caution): **{kappa(pairs, True):.2f}**. "
            f"Rough guide: 0.61-0.80 substantial, above 0.80 almost perfect.")
        danger = [o for o in scored if o["_machine"] == "safe" and o["final_risk_level"] == "risky"]
        over = [o for o in scored if o["_machine"] == "risky" and o["final_risk_level"] == "safe"]
        add(f"\nDangerous errors (model said **safe**, truth **risky**): **{len(danger)}**"
            + (": " + ", ".join(o["clause_id"] for o in danger[:10]) if danger else "")
            + f". False alarms (model said risky, truth safe): {len(over)}.")
    add("")

    add("### Which review reasons actually found errors?\n")
    add("| reason | rows reviewed | model wrong | error rate |\n|---|---|---|---|")
    per = defaultdict(lambda: [0, 0])
    for o in scored:
        for rs in set(x.split(":")[0] for x in (o["_ans"]["reasons"] or "").split(";") if x):
            per[rs][0] += 1
            per[rs][1] += o["_machine"] != o["final_risk_level"]
    for rs, (n, bad) in sorted(per.items(), key=lambda kv: -kv[1][1] / max(kv[1][0], 1)):
        add(f"| {rs} | {n} | {bad} | {pct(bad, n)} |")
    add("\nA reason with a high error rate is worth keeping; one with ~0% errors over many rows can be dropped next time.\n")

    add("## 3. Do the extra votes predict mistakes?\n")
    add("| votes | rows reviewed | model right | accuracy |\n|---|---|---|---|")
    for name, cond in (("unanimous", lambda v: len(set(v)) == 1 and len(v) > 1), ("split", lambda v: len(set(v)) > 1)):
        g = [o for o in scored if cond(o["risk_votes"].split("|"))]
        k = sum(o["_machine"] == o["final_risk_level"] for o in g)
        add(f"| {name} | {len(g)} | {k} | {pct(k, len(g))} |")
    add("\nIf unanimous rows are almost as often wrong as split rows, votes are not adding information. "
        "Remember that unanimous-but-wrong rows (like the lock-in clause) are only caught by the audits and the random sample.\n")

    add("## 4. Clause type\n")
    mism = [o for o in nonpilot if o["label_source"] != "unlabeled" and o["llm_clause_type"]
            and o["llm_clause_type"] != o["mapped_clause_type"]]
    ok_t = [o for o in nonpilot if o["llm_clause_type"]]
    add(f"Model's clause type equals your `mapped_clause_type` on {len(ok_t) - len(mism)} of {len(ok_t)} labelled rows "
        f"({pct(len(ok_t) - len(mism), len(ok_t))}). `final_clause_type` = your mapped type unless you filled "
        f"`correct_clause_type` ({sum(o['final_clause_type'] != o['mapped_clause_type'] for o in final_rows)} rows changed).")
    if mism:
        add("\nDisagreements: " + ", ".join(f"{o['clause_id']} (you: {o['mapped_clause_type']}, model: {o['llm_clause_type']})"
                                             for o in mism[:15]) + (" ..." if len(mism) > 15 else ""))
    add("")

    add("## 5. Simplified-text quality (rows you reviewed)\n")
    t = [o for o in reviewed if o["_ans"] and o["_ans"]["txt"]]
    bad_t = [o for o in t if o["_ans"]["txt"] == "no"]
    add(f"text_ok answered on {len(t)} rows; text needed fixing on {len(bad_t)} ({pct(len(bad_t), len(t))}).")
    fc = Counter(k for o in bad_t for k in o["_ans"]["fixed"])
    if fc:
        add("Fields edited: " + ", ".join(f"{k.replace('fixed_', '')} x{v}" for k, v in fc.most_common()) + ".")
    unchecked = sum(1 for o in nonpilot if o["text_source"] == "llm_unchecked")
    add(f"\n**{unchecked} rows keep model-written text nobody read.** If you train the simplifier (A6/A7) on them, "
        f"expect roughly the same text error rate as above to be baked in.\n")

    add("## 6. Class balance (final labels, train split)\n")
    tr = [o for o in final_rows if o["split"] == "train" and o["final_risk_level"]]
    cc = Counter(o["final_risk_level"] for o in tr)
    add("Risk: " + ", ".join(f"{l} {cc.get(l, 0)}" for l in LABELS) + f"  (total {len(tr)})\n")
    add("| clause type | safe | caution | risky | total |\n|---|---|---|---|---|")
    thin = []
    for ty in sorted(TYPES):
        g = [o for o in tr if o["final_clause_type"] == ty]
        c = Counter(o["final_risk_level"] for o in g)
        add(f"| {ty} | {c.get('safe', 0)} | {c.get('caution', 0)} | {c.get('risky', 0)} | {len(g)} |")
        if len(g) < 15:
            thin.append(f"{ty} ({len(g)})")
    if thin:
        add("\nFewer than 15 train rows (a classifier will find these hard): " + ", ".join(thin) + ".")
    add("")
    tl = Counter(o["language"] for o in final_rows)
    add("Languages: " + ", ".join(f"{k} {v}" for k, v in tl.items()) + ". "
        "Gujarati rows are too few for a separate accuracy figure; keep them in the test split and read them all.\n")

    add("## 7. Readability (Flesch-Kincaid grade of the final text)\n")
    add("| text | rows | mean | median | max |\n|---|---|---|---|---|")
    for name, fld in (("original clause", "final_normalized_clause"), ("teen", "final_level_teen"),
                      ("adult", "final_level_adult"), ("senior", "final_level_senior")):
        vals = []
        for o in final_rows:
            if not o["final_risk_level"]:
                continue
            txt = o[fld] if fld != "final_normalized_clause" else (o["normalized_clause"] or o["original_clause"])
            g = fk(txt)
            if g is not None:
                vals.append(g)
        if vals:
            add(f"| {name} | {len(vals)} | {statistics.mean(vals):.1f} | {statistics.median(vals):.1f} | {max(vals):.1f} |")
        else:
            add(f"| {name} | 0 | (textstat unavailable) | | |")
    add("\nGrade is a rough guide for English only; very short texts give extreme values.\n")

    add("## 8. Ready for A5 / A6 / A7?\n")
    checks = [
        ("every test row reviewed", not test_unreviewed, f"{len(test_unreviewed)} test rows still unreviewed"),
        ("no rows left without a label", not any(o["label_source"] in ("unlabeled", "invalid", "blocked_pii") for o in final_rows),
         "some rows are unlabeled / invalid / blocked_pii - label them by hand"),
        ("random sample of at least 30 train rows reviewed", len(sample) >= 30, f"only {len(sample)} sample rows"),
        ("model-vs-you kappa at least 0.60", bool(pairs) and kappa(pairs) >= 0.60, "kappa low or no reviewed rows"),
    ]
    for name, ok, why in checks:
        add(f"- [{'x' if ok else ' '}] {name}" + ("" if ok else f"  <- {why}"))
    add("")
    report = "\n".join(L)
    rp = config.EXPORT_DIR / f"qa_report_{config.PROMPT_VERSION}.md"
    rp.write_text(report, encoding="utf-8")

    print(f"wrote {out_path}   ({len(final_rows)} rows)")
    print(f"wrote {rp}\n")
    for w_ in warns[:20]:
        print("warning:", w_)
    unrev = [o for o in nonpilot if o["reviewed"] != "True" and o["label_source"] == "llm_silver"]
    print(f"reviewed {len(reviewed)} rows, {len(unrev)} stay as unread llm_silver "
          f"(train {len(unreviewed_train)}, test {len(test_unreviewed)})")
    if test_unreviewed:
        print("TEST ROWS NOT REVIEWED:", ", ".join(o["clause_id"] for o in test_unreviewed[:10]),
              "..." if len(test_unreviewed) > 10 else "")
        if args.strict:
            sys.exit(2)


if __name__ == "__main__":
    main()
