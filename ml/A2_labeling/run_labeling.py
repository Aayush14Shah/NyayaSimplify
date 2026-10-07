"""A2 labeling runner (resumable).

  python run_labeling.py --dry-run            # print one full prompt, no API call
  python run_labeling.py --pilot              # label the 25 pilot rows (+ votes)
  python run_labeling.py --full               # label every remaining row
  python run_labeling.py --full --no-votes    # main labels only (votes can be added later)

Safe to stop (Ctrl+C) and re-run at any time: finished work is read from cache/labels.jsonl and skipped.
"""
import argparse, csv, json, random, time
from collections import defaultdict
from pydantic import ValidationError

import config
import prompt_builder as pb
from schema import MainLabel, RiskVote, check_translation, reasoning_came_first
from pii_guard import find_pii


# ---------------- data ----------------
def load_rows() -> list[dict]:
    with open(config.DATA_CSV, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    assert rows and "clause_id" in rows[0] and "split" in rows[0], "CSV must have clause_id and split columns"
    return rows


def fewshot_ids() -> set[str]:
    return {ex["clause_id"] for ex in pb.load_fewshot()}


def pick_pilot(rows: list[dict]) -> list[str]:
    """25 TRAIN rows: one per category first, then random fill; >=2 Gujarati; no few-shot or near-duplicate rows."""
    if config.PILOT_IDS.exists():
        return json.loads(config.PILOT_IDS.read_text())
    rng = random.Random(config.PILOT_SEED)
    pool = [r for r in rows if r["split"] == "train" and r["clause_id"] not in fewshot_ids()
            and not r.get("near_duplicate_of")]
    by_cat = defaultdict(list)
    for r in pool:
        by_cat[r["mapped_clause_type"]].append(r)
    chosen = [rng.choice(v)["clause_id"] for _, v in sorted(by_cat.items())]
    guj = [r["clause_id"] for r in pool if r["language"].lower() != "english" and r["clause_id"] not in chosen]
    while sum(1 for c in chosen if by_id(rows)[c]["language"].lower() != "english") < 2 and guj:
        chosen.append(guj.pop(rng.randrange(len(guj))))
    rest = [r["clause_id"] for r in pool if r["clause_id"] not in chosen]
    rng.shuffle(rest)
    chosen += rest[: max(0, config.PILOT_SIZE - len(chosen))]
    config.PILOT_IDS.parent.mkdir(parents=True, exist_ok=True)
    config.PILOT_IDS.write_text(json.dumps(chosen, indent=2))
    return chosen


_BY_ID = None
def by_id(rows):
    global _BY_ID
    if _BY_ID is None:
        _BY_ID = {r["clause_id"]: r for r in rows}
    return _BY_ID


# ---------------- cache ----------------
def done_keys() -> set[tuple]:
    """(clause_id, kind) already finished OK for the CURRENT prompt version."""
    keys = set()
    if config.CACHE_JSONL.exists():
        for line in config.CACHE_JSONL.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                if rec["prompt_version"] == config.PROMPT_VERSION and rec["status"] in ("ok", "blocked_pii"):
                    keys.add((rec["clause_id"], rec["kind"]))
    return keys


def save(rec: dict):
    config.CACHE_JSONL.parent.mkdir(parents=True, exist_ok=True)
    rec.update(prompt_version=config.PROMPT_VERSION, ts=time.strftime("%Y-%m-%dT%H:%M:%S"))
    with open(config.CACHE_JSONL, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


# ---------------- one call with validation + re-prompt ----------------
def ask(client, system, prompt, model, temperature, row, kind):
    model_cls = MainLabel if kind == "main" else RiskVote
    last_err, raw = None, None
    for attempt in range(config.MAX_SCHEMA_RETRIES + 1):
        p = prompt if last_err is None else (
            f"{prompt}\n\nYour previous answer was invalid ({last_err}). "
            f"Return the corrected JSON object only, keys in the required order.")
        raw = client.generate_json(system, p, temperature, model)
        try:
            obj = model_cls.model_validate(raw)
            if kind == "main":
                check_translation(obj, row["language"])
            return {"status": "ok", "output": obj.model_dump(mode="json"),
                    "reasoning_first": reasoning_came_first(raw), "attempts": attempt + 1}
        except (ValidationError, ValueError) as e:
            last_err = str(e).replace("\n", " ")[:300]
    return {"status": "invalid", "error": last_err, "raw": raw, "attempts": config.MAX_SCHEMA_RETRIES + 1}


# ---------------- main ----------------
def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--dry-run", action="store_true")
    g.add_argument("--pilot", action="store_true")
    g.add_argument("--full", action="store_true")
    ap.add_argument("--no-votes", action="store_true")
    ap.add_argument("--limit", type=int, default=0, help="only process the first N target rows")
    args = ap.parse_args()

    rows = load_rows()
    rows_by_id = by_id(rows)
    fewshot = pb.load_fewshot()
    rubric = pb.load_rubric()
    sys_main = pb.build_system_instruction(rubric, "main")
    sys_vote = pb.build_system_instruction(rubric, "vote")
    gold = fewshot_ids()

    if args.dry_run:
        target = rows_by_id[pick_pilot(rows)[0]]
        print("=== SYSTEM ===\n" + sys_main + "\n\n=== USER ===\n" + pb.build_user_prompt(target, fewshot, rows_by_id))
        return

    ids = pick_pilot(rows) if args.pilot else [r["clause_id"] for r in rows if r["clause_id"] not in gold]
    if args.limit:
        ids = ids[: args.limit]
    kinds = ["main"] + ([] if args.no_votes else [f"vote{i}" for i in range(1, config.N_EXTRA_VOTES + 1)])
    done = done_keys()
    todo = [(cid, k) for cid in ids for k in kinds if (cid, k) not in done]
    print(f"prompt {config.PROMPT_VERSION} | model {config.MODEL} | {len(ids)} rows | "
          f"{len(todo)} calls to do ({len(ids) * len(kinds) - len(todo)} already cached)")
    if not todo:
        return

    from gemini_client import GeminiClient, QuotaExhausted
    client = GeminiClient()
    n_ok = n_bad = n_pii = 0
    try:
        for i, (cid, kind) in enumerate(todo, 1):
            if config.MAX_CALLS_PER_RUN and client.calls >= config.MAX_CALLS_PER_RUN:
                print(f"Reached MAX_CALLS_PER_RUN={config.MAX_CALLS_PER_RUN}. Re-run later to continue.")
                break
            row = rows_by_id[cid]
            hits = find_pii(row["original_clause"])
            if hits:
                if kind == "main":
                    save({"clause_id": cid, "kind": kind, "status": "blocked_pii", "pii": hits})
                    print(f"[{i}/{len(todo)}] {cid}: BLOCKED (possible personal data: {hits}) - redact and re-run")
                    n_pii += 1
                continue
            is_main = kind == "main"
            model = config.MODEL if is_main else config.VOTE_MODEL
            temp = config.MAIN_TEMPERATURE if is_main else config.VOTE_TEMPERATURE
            prompt = pb.build_user_prompt(row, fewshot, rows_by_id, "main" if is_main else "vote")
            res = ask(client, sys_main if is_main else sys_vote, prompt, model, temp, row, kind)
            save({"clause_id": cid, "kind": kind, "model": model, "temperature": temp, **res})
            if res["status"] == "ok":
                n_ok += 1
                lvl = res["output"]["risk_level"]
                print(f"[{i}/{len(todo)}] {cid} {kind}: {lvl}" + ("" if res["reasoning_first"] else "  (warning: reasoning not first)"))
            else:
                n_bad += 1
                print(f"[{i}/{len(todo)}] {cid} {kind}: INVALID after retries -> {res['error'][:120]}")
    except QuotaExhausted:
        print("Rate limit / daily quota hit even after retries. Everything so far is saved; re-run later.")
    except KeyboardInterrupt:
        print("\nStopped by user. Everything so far is saved; re-run the same command to continue.")
    print(f"done: {n_ok} ok, {n_bad} invalid, {n_pii} blocked for personal data, {client.calls} API calls")


if __name__ == "__main__":
    main()
