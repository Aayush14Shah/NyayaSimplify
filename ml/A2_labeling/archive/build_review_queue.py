"""Build the human-review queue from the labelled export.

Run order:   run_labeling.py --full  ->  export_results.py  ->  build_review_queue.py  ->  (you review)  ->  merge_and_report.py

  python build_review_queue.py                 # writes review/queue_<prompt>.csv  (your working file)
  python build_review_queue.py --preview       # only print counts, write nothing
  python build_review_queue.py --sample-pct 20 # bigger random sample (rows already in a 15% sample stay in it)
  python build_review_queue.py --allow-partial # build even if some rows have no label / no votes yet
  python build_review_queue.py --force         # overwrite an existing queue  (DESTROYS your review work)

Who goes into the queue
  1. every TEST row                      (test labels must be human-checked: this is the exam paper)
  2. every row the model or the votes were unsure about (see review_reason from export_results.py)
  3. every row a cheap automatic AUDIT flags:
       audit_keyword:<w>   label is 'safe' but the clause contains a danger word (lock-in, forfeit, deduct ...)
       audit_term:<w>      the simplified text uses a word (deposit, penalty, fine ...) the clause never says
       audit_number:<n>    the simplified text contains a number that is not in the clause or agreement facts
  4. a RANDOM SAMPLE of train rows that nothing flagged (this gives the honest accuracy estimate for the
     rows nobody reads). The sample is chosen by a fixed hash of clause_id, so re-running never changes it.
Rows with label_source = human_gold (the 9 few-shot examples) are never queued.
"""
import argparse, csv, hashlib, re, sys
from collections import Counter

import config

REVIEW_DIR = config.BASE_DIR / "review"
SAMPLE_PCT_DEFAULT = 15
SAMPLE_SALT = "a2-review-sample-v1"

# ---------------------------------------------------------------- audit 1: danger words in 'safe' rows
SAFE_DANGER_WORDS = {            # label -> regex searched in the clause (original + English translation)
    "lock-in":          r"lock[\s-]?in|locking[\s-]?in",
    "forfeit":          r"forfeit",
    "deduct":           r"deduct",
    "immediately":      r"immediate|forthwith",
    "at any time":      r"at any time|any time|anytime",
    "without notice":   r"without (?:any |prior |previous )?notice",
    "sole discretion":  r"sole discretion|absolute discretion",
    "non-refundable":   r"non[\s-]?refundable",
    "penalty":          r"penalt|liquidated damages",
    "fine":             r"\bfine[sd]?\b",
    "gujarati:lock":    r"લોક",
    "gujarati:cut":     r"કાપી|કપાત",
    "gujarati:seize":   r"જપ્ત",
    "gujarati:urgent":  r"તાત્કાલિક",
    "gujarati:anytime": r"ગમે ત્યારે",
    "gujarati:penalty": r"દંડ",
}

# ---------------------------------------------------------------- audit 2: words the output may not invent
# output_word_regex -> regex that must appear in the clause for the word to be justified
INVENTION_WATCH = {
    "deposit":  (r"\bdeposits?\b",               r"deposit|advance|security|ડીપોઝીટ|ડિપોઝિટ|અનામત"),
    "penalty":  (r"\bpenalt\w*|\bfined?\b",      r"penalt|\bfine|forfeit|deduct|damages|liquidated|દંડ|કાપી|જપ્ત"),
    "interest": (r"\binterest\b",                r"interest|વ્યાજ"),
    "refund":   (r"\brefund\w*",                 r"refund|return|repay|give back|પરત"),
    "deduct":   (r"\bdeduct\w*",                 r"deduct|adjust|set[\s-]?off|કાપી|કપાત"),
    "forfeit":  (r"\bforfeit\w*",                r"forfeit|જપ્ત"),
    "evict":    (r"\bevict\w*",                  r"evict|vacat|remove|ખાલી"),
    "lawyer":   (r"\blawyer\w*|\battorney\w*|\badvocate\w*", r"lawyer|attorney|advocate|legal|counsel|solicitor|વકીલ"),
    "court":    (r"\bcourts?\b",                 r"court|arbitrat|jurisdiction|action|suit|litigation|proceeding|tribunal|કોર્ટ|અદાલત"),
    "police":   (r"\bpolice\b",                  r"police|પોલીસ"),
}
TEXT_FIELDS = ["risk_reason", "consequence", "level_teen", "level_adult", "level_senior"]
CONTEXT_FIELDS = ["rent_amount", "deposit_amount", "notice_period", "furnished_status"]

# ---------------------------------------------------------------- audit 3: numbers
DIGIT_MAP = str.maketrans("૦૧૨૩૪૫૬૭૮૯०१२३४५६७८९", "01234567890123456789")
NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
                "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20,
                "thirty": 30, "forty": 40, "sixty": 60, "ninety": 90, "hundred": 100,
                "once": 1, "twice": 2, "double": 2, "thrice": 3, "triple": 3}
NUM_RE = re.compile(r"\d[\d,]*(?:\.\d+)?")
RATIO_RE = re.compile(r"\b\d+(?:\.\d+)?\s?(?:x|times)\b", re.I)    # "6x" / "3 times" are derived ratios


def numbers_in(text: str, words: bool = True) -> set[str]:
    text = (text or "").translate(DIGIT_MAP)
    out = set()
    for m in NUM_RE.findall(text):
        s = m.replace(",", "").rstrip(".")
        try:
            v = float(s)
        except ValueError:
            continue
        out.add(str(int(v)) if v == int(v) else str(v))
    for w in (re.findall(r"[a-z]+", text.lower()) if words else []):
        if w in NUMBER_WORDS:
            out.add(str(NUMBER_WORDS[w]))
    return out


def audit(row: dict) -> list[str]:
    """Cheap automatic checks. They cannot prove a label wrong, they only decide which rows a human reads."""
    flags = []
    clause = f"{row.get('original_clause', '')} {row.get('normalized_clause', '')}".lower()
    if row.get("risk_level") == "safe":
        hits = [name for name, rx in SAFE_DANGER_WORDS.items() if re.search(rx, clause)]
        flags += [f"audit_keyword:{h}" for h in hits[:2]]
    out_text = " ".join(row.get(f, "") for f in TEXT_FIELDS).lower()
    for name, (out_rx, justify_rx) in INVENTION_WATCH.items():
        if re.search(out_rx, out_text) and not re.search(justify_rx, clause):
            flags.append(f"audit_term:{name}")
    allowed = numbers_in(clause) | numbers_in(" ".join(row.get(f, "") for f in CONTEXT_FIELDS))
    # only DIGITS in the output are checked (number words like "two months" are normal paraphrase)
    out_numbers = numbers_in(RATIO_RE.sub(" ", " ".join(row.get(f, "") for f in TEXT_FIELDS)), words=False)
    bad = sorted(out_numbers - allowed, key=lambda n: float(n))
    if bad:
        flags.append("audit_number:" + ",".join(bad[:3]))
    return flags


def in_random_sample(clause_id: str, pct: float) -> bool:
    h = int(hashlib.sha256(f"{SAMPLE_SALT}:{clause_id}".encode()).hexdigest(), 16) % 10000
    return h < pct * 100            # raising pct only ADDS rows, never swaps them


QUEUE_COLS = ["clause_id", "split", "priority", "review_reason", "mapped_clause_type", "language",
              "furnished_status", "rent_amount", "deposit_amount", "notice_period",
              "original_clause", "normalized_clause",
              "risk_level", "risk_votes", "risk_reason", "consequence", "reasoning",
              "level_teen", "level_adult", "level_senior",
              "llm_clause_type", "ambiguity_flag", "confidence"]
REVIEWER_COLS = ["label_ok (yes/no)", "correct_risk_level", "correct_clause_type", "text_ok (yes/no)",
                 "fixed_risk_reason", "fixed_consequence", "fixed_level_teen", "fixed_level_adult",
                 "fixed_level_senior", "review_notes"]
SOFT_REASONS = {"test_split", "translation_check", "random_sample"}      # do not raise priority


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--allow-partial", action="store_true")
    ap.add_argument("--sample-pct", type=float, default=SAMPLE_PCT_DEFAULT)
    args = ap.parse_args()

    src = config.EXPORT_DIR / f"labeled_{config.PROMPT_VERSION}.csv"
    if not src.exists():
        sys.exit(f"{src} not found. Run:  python export_results.py")
    with open(src, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    todo = [r for r in rows if r["label_source"] != "human_gold"]
    unlabeled = [r for r in todo if not r["label_source"]]
    labeled = [r for r in todo if r["label_source"]]
    ok_rows = [r for r in labeled if r["label_source"] == "llm"]
    no_votes = [r for r in ok_rows if len(r["risk_votes"].split("|")) < 1 + config.N_EXTRA_VOTES]
    problems = []
    if unlabeled:
        problems.append(f"{len(unlabeled)} rows have no label yet (run_labeling.py --full did not finish)")
    if no_votes and config.N_EXTRA_VOTES:
        problems.append(f"{len(no_votes)} rows have fewer than {config.N_EXTRA_VOTES} extra votes "
                        f"(run  python run_labeling.py --full  without --no-votes, then  python export_results.py)")
    if problems and not args.allow_partial:
        sys.exit("Not ready to build the queue:\n  - " + "\n  - ".join(problems) +
                 "\nFinish those first (or use --allow-partial if you accept a partial queue).")

    queue, pool = [], 0
    for r in labeled:
        reasons = [x for x in (r["review_reason"] or "").split(";") if x]
        if r["label_source"] == "llm":
            reasons += audit(r)
        else:                                                    # invalid / blocked_pii: human must label by hand
            reasons.append("needs_manual_label")
        flagged = bool(reasons) or r["split"] == "test"
        if r["split"] == "test" and "test_split" not in reasons:
            reasons.insert(0, "test_split")
        if not flagged and r["split"] == "train":
            pool += 1
            if in_random_sample(r["clause_id"], args.sample_pct):
                reasons.append("random_sample")
        if reasons:
            r["review_reason"] = ";".join(dict.fromkeys(reasons))
            r["priority"] = sum(1 for x in reasons if x.split(":")[0] not in SOFT_REASONS)
            queue.append(r)
    queue.sort(key=lambda r: (-r["priority"], r["split"] != "test", r["clause_id"]))

    cnt = Counter(x.split(":")[0] for r in queue for x in r["review_reason"].split(";"))
    print(f"labelled rows considered : {len(labeled)}   (few-shot gold excluded: {len(rows) - len(todo)})")
    print(f"queue size               : {len(queue)}   test={sum(r['split'] == 'test' for r in queue)}  "
          f"train={sum(r['split'] == 'train' for r in queue)}")
    print(f"unflagged train pool     : {pool}   random sample drawn: {cnt.get('random_sample', 0)} "
          f"({args.sample_pct:g}%)")
    print("rows per reason          :", dict(cnt.most_common()))
    if cnt.get("random_sample", 0) < 30:
        print("note: fewer than 30 random-sample rows -> the accuracy estimate will have a wide error bar "
              "(try --sample-pct 25).")
    for p in problems:
        print("WARNING:", p)
    if args.preview:
        return

    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    dest = REVIEW_DIR / f"queue_{config.PROMPT_VERSION}.csv"
    if dest.exists() and not args.force:
        sys.exit(f"{dest} already exists - that is YOUR review file, so it was not touched.\n"
                 f"(--force overwrites it and loses your answers.)")
    with open(dest, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=QUEUE_COLS + REVIEWER_COLS, extrasaction="ignore")
        w.writeheader()
        w.writerows(queue)
    print(f"\nwrote {dest}")
    print("""
HOW TO REVIEW  (open in VS Code or Google Sheets; Excel is fine if you save as 'CSV UTF-8' or .xlsx)
  label_ok (yes/no)    is the RISK LABEL (safe / caution / risky) right?  yes = leave the rest of the label alone
  correct_risk_level   fill ONLY when label_ok = no  (safe / caution / risky)
  correct_clause_type  fill ONLY if mapped_clause_type itself is wrong
  text_ok (yes/no)     are risk_reason, consequence and the three simplifications correct and faithful to the clause?
  fixed_*              fill ONLY when text_ok = no, with the corrected text (leave other fixed_* cells empty)
  review_notes         anything you want to remember
Label and text are judged separately: a right label with a wrong sentence is  label_ok = yes, text_ok = no.
Never type 'ok' or 'fix' - only yes / no. Do not edit any other column.""")


if __name__ == "__main__":
    main()
