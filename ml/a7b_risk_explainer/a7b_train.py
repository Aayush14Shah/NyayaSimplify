"""A7 extension - risk explanation generator: LoRA fine-tune of flan-t5-base, one shared
adapter for both explanation tasks (risk_reason, consequence), selected via an instruction
prefix the same way a7_train.py selects teen/adult/senior - see that file for the full
design-rule comments, kept identical here except where noted.

Trained as a SEPARATE adapter from the a7_simplification one on purpose: mixing explanation
generation into the simplifier's own small LoRA risks degrading both on this dataset size.
A second adapter costs one extra model load at inference and can be disabled independently
if its quality doesn't clear the bar.

Each dataset row becomes 2 training examples (one per task):
  input  = f"{PREFIX[task]} (classified as {final_risk_level}): {normalized_clause}"
  target = final_risk_reason / final_consequence

Conditioning on clause_type/risk_level: both come from `final_clause_type` / `final_risk_level`
(the SAME columns A5/A6 are themselves trained to predict), so at inference the explainer is
conditioned on A5/A6's own predictions, not on something it has to re-derive. This means the
explanation justifies whichever label A5/A6 already produced, including when that label is
wrong - it is a post-hoc rationalization of the classifier's decision, not independent reasoning.

Modes
  python a7b_train.py cv     --model google/flan-t5-base   # grouped 5-fold CV on train rows only
  python a7b_train.py final  --model google/flan-t5-base   # train on ALL train rows, evaluate test ONCE, save adapter
  add --smoke for an offline pipeline check with a tiny random T5 config (numbers are meaningless)

Design rules (mirrors a7_train.py)
  * Input = normalized_clause + final_clause_type + final_risk_level, split from `split`, folds from `cv_fold`.
  * Targets = final_risk_reason / final_consequence (human-reviewed, not the raw LLM output columns).
  * Hyperparameters are fixed up front. Nothing is tuned on test, same fixed epoch count in CV and final.
  * Base flan-t5-base weights are frozen; only the LoRA adapter (q, v projections) is trained.
  * Seeds fixed; runs on CPU if no GPU (impractical there - see a7_train.py's CPU timing notes; use Colab GPU).
  * Eval metrics, per task: ROUGE-L against the reference, and digit_preservation_rate (reused from
    a7_train.py) as a fabrication check on the consequence text in particular. Reported BOTH overall
    and broken down by risk_level - train only has 24-28 "risky" rows (vs. ~310 "safe"), so an overall
    average would hide exactly the class where a wrong/fabricated explanation matters most.
"""
import argparse, json, os, random, re, time
import numpy as np, pandas as pd, torch
from rouge_score import rouge_scorer
from transformers import (AutoTokenizer, AutoModelForSeq2SeqLM, T5Config,
                          T5ForConditionalGeneration, get_linear_schedule_with_warmup)
from peft import LoraConfig, TaskType, get_peft_model

SEED, LR, EPOCHS, BATCH, MAX_IN_LEN, MAX_OUT_LEN, WARMUP, WD = 42, 1e-4, 10, 8, 256, 128, 0.1, 0.01
LORA_R, LORA_ALPHA, LORA_DROPOUT, LORA_TARGETS = 16, 32, 0.05, ["q", "v"]
TEXT, CLAUSE_TYPE_COL, RISK_LEVEL_COL = "normalized_clause", "final_clause_type", "final_risk_level"
TASKS = ["risk_reason", "consequence"]
PREFIX = {
    "risk_reason": "explain why this {clause_type} clause is classified as {risk_level}",
    "consequence": "explain the consequence of not complying with this {clause_type} clause, classified as {risk_level}",
}
TARGET_COL = {"risk_reason": "final_risk_reason", "consequence": "final_consequence"}
RISK_LEVELS = ["safe", "caution", "risky"]
_rouge = rouge_scorer.RougeScorer(["rougeL"], use_stemmer=True)


def set_seed(s):
    random.seed(s); np.random.seed(s); torch.manual_seed(s); torch.cuda.manual_seed_all(s)
    torch.use_deterministic_algorithms(False)  # CPU/GPU kernels are not all deterministic; seeds fix the rest


def load(csv):
    df = pd.read_csv(csv, encoding="utf-8-sig")
    df["cv_fold"] = df["cv_fold"].astype(str)
    return df


def to_examples(df):
    """One dataset row -> 2 rows (clause_id, task, risk_level, input, target)."""
    rows = []
    for _, r in df.iterrows():
        clause_type, risk_level = r[CLAUSE_TYPE_COL], r[RISK_LEVEL_COL]
        for task in TASKS:
            prefix = PREFIX[task].format(clause_type=clause_type, risk_level=risk_level)
            rows.append({"clause_id": r["clause_id"], "cv_fold": r["cv_fold"], "task": task,
                         "risk_level": risk_level, "input": f"{prefix}: {r[TEXT]}",
                         "target": str(r[TARGET_COL[task]])})
    return pd.DataFrame(rows)


def build_model(args):
    if args.smoke:  # offline check only: tiny random T5 weights, real t5-small tokenizer (cheap, cached)
        tok = AutoTokenizer.from_pretrained("t5-small")
        cfg = T5Config(vocab_size=len(tok), d_model=16, d_ff=32, num_layers=1, num_heads=2, d_kv=8,
                       decoder_start_token_id=tok.pad_token_id, pad_token_id=tok.pad_token_id)
        base = T5ForConditionalGeneration(cfg)
    else:
        tok = AutoTokenizer.from_pretrained(args.model)
        base = AutoModelForSeq2SeqLM.from_pretrained(args.model)
    lora_cfg = LoraConfig(task_type=TaskType.SEQ_2_SEQ_LM, r=LORA_R, lora_alpha=LORA_ALPHA,
                          lora_dropout=LORA_DROPOUT, target_modules=LORA_TARGETS)
    model = get_peft_model(base, lora_cfg)
    return tok, model


def encode_batch(tok, inputs, targets, device):
    enc = tok(inputs, truncation=True, max_length=MAX_IN_LEN, padding=True, return_tensors="pt")
    lab = tok(text_target=targets, truncation=True, max_length=MAX_OUT_LEN, padding=True, return_tensors="pt")
    labels = lab["input_ids"]
    labels[labels == tok.pad_token_id] = -100  # ignored in loss
    return {k: v.to(device) for k, v in enc.items()}, labels.to(device)


def generate(model, tok, inputs, device, bs=16, max_new_tokens=MAX_OUT_LEN):
    model.eval(); out = []
    with torch.no_grad():
        for i in range(0, len(inputs), bs):
            enc = tok(inputs[i:i + bs], truncation=True, max_length=MAX_IN_LEN, padding=True, return_tensors="pt")
            enc = {k: v.to(device) for k, v in enc.items()}
            ids = model.generate(**enc, max_new_tokens=max_new_tokens)
            out.extend(tok.batch_decode(ids, skip_special_tokens=True))
    return out


def train_one(make_model_tok, ex_df, device, epochs, val_df=None):
    """val_df (optional): a held-out slice of TRAIN (never test), used only to track per-epoch
    val ROUGE-L for early-stop epoch selection. Returns (model, tok, val_curve) when given, else (model, tok)."""
    set_seed(SEED)
    tok, model = make_model_tok()
    model.to(device)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=LR, weight_decay=WD)
    n = len(ex_df)
    steps = epochs * int(np.ceil(n / BATCH))
    sch = get_linear_schedule_with_warmup(opt, int(WARMUP * steps), steps)
    inputs, targets = ex_df["input"].tolist(), ex_df["target"].tolist()
    g = torch.Generator().manual_seed(SEED)
    val_curve = []
    for ep in range(epochs):
        model.train(); perm = torch.randperm(n, generator=g).tolist(); tot = 0
        for i in range(0, n, BATCH):
            idx = perm[i:i + BATCH]
            enc, labels = encode_batch(tok, [inputs[j] for j in idx], [targets[j] for j in idx], device)
            loss = model(**enc, labels=labels).loss
            loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step(); sch.step(); opt.zero_grad(); tot += loss.item() * len(idx)
        msg = f"    epoch {ep + 1}/{epochs} train loss {tot / n:.4f}"
        if val_df is not None:
            vp = generate(model, tok, val_df["input"].tolist(), device)
            vr = np.mean([_rouge.score(ref, hyp)["rougeL"].fmeasure for ref, hyp in zip(val_df["target"], vp)])
            val_curve.append(vr)
            msg += f" val ROUGE-L {vr:.4f}"
        print(msg, flush=True)
    return (model, tok, val_curve) if val_df is not None else (model, tok)


def _strip_thousands_separators(text):
    """"24,000" -> "24000" so a reformatted number isn't mistaken for a dropped one."""
    return re.sub(r"(?<=\d),(?=\d{3}\b)", "", text)


def digit_preservation_rate(original, generated, min_digits=3):
    """Fraction of distinct digit-sequences of at least `min_digits` digits in `original` that also
    appear in `generated`. 1.0 if original has no such digit-sequence. Reused from a7_train.py as a
    fabrication check - a risk_reason/consequence that invents a rent/deposit figure not in the
    source clause is a worse failure mode here than in simplification, since this text is framed
    as advisory ("why this is risky" / "what happens if you don't comply")."""
    orig_nums = {n for n in re.findall(r"\d+", _strip_thousands_separators(original)) if len(n) >= min_digits}
    if not orig_nums:
        return 1.0
    gen_nums = set(re.findall(r"\d+", _strip_thousands_separators(generated)))
    return len(orig_nums & gen_nums) / len(orig_nums)


def eval_group(originals, references, hypotheses):
    rouge_l = [_rouge.score(r, h)["rougeL"].fmeasure for r, h in zip(references, hypotheses)]
    dpr = [digit_preservation_rate(o, h) for o, h in zip(originals, hypotheses)]
    return dict(n=len(hypotheses), mean_rouge_l=float(np.mean(rouge_l)) if rouge_l else None,
               mean_digit_preservation=float(np.mean(dpr)) if dpr else None)


def eval_by_task_and_risk_level(originals, ex_df, hypotheses):
    """ex_df rows + aligned `hypotheses` -> {task: {"overall": {...}, "by_risk_level": {level: {...}}}}.
    Broken out by risk_level (not just overall) because train has only 24-28 "risky" rows out of ~360 -
    an overall average is dominated by "safe" and would hide weakness on the class that matters most."""
    out = {}
    for task in TASKS:
        tmask = (ex_df["task"] == task).to_numpy()
        t_orig = [o for o, m in zip(originals, tmask) if m]
        t_ref = ex_df.loc[tmask, "target"].tolist()
        t_hyp = [h for h, m in zip(hypotheses, tmask) if m]
        t_levels = ex_df.loc[tmask, "risk_level"].tolist()
        by_level = {}
        for lvl in RISK_LEVELS:
            lmask = [l == lvl for l in t_levels]
            if not any(lmask):
                continue
            by_level[lvl] = eval_group([o for o, m in zip(t_orig, lmask) if m],
                                       [r for r, m in zip(t_ref, lmask) if m],
                                       [h for h, m in zip(t_hyp, lmask) if m])
        out[task] = dict(overall=eval_group(t_orig, t_ref, t_hyp), by_risk_level=by_level)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["cv", "final"])
    ap.add_argument("--csv", default="rental_dataset_labeled_v2.csv")
    ap.add_argument("--model", default="google/flan-t5-base")
    ap.add_argument("--out", default="a7b_outputs")
    ap.add_argument("--smoke", action="store_true")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--no-save", action="store_true", help="final mode: skip saving the adapter folder")
    ap.add_argument("--epochs", type=int, default=None,
                     help="override the fixed epoch count. Default: EPOCHS=%d for both modes." % EPOCHS)
    args = ap.parse_args()
    global SEED
    SEED = args.seed
    seed_sfx = "" if args.seed == 42 else f"_seed{args.seed}"
    epochs = 1 if args.smoke else (args.epochs or EPOCHS)
    os.makedirs(args.out, exist_ok=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    df = load(args.csv)
    tr_rows, te_rows = df[df.split == "train"].reset_index(drop=True), df[df.split == "test"].reset_index(drop=True)
    tr, te = to_examples(tr_rows), to_examples(te_rows)
    make_model_tok = lambda: build_model(args)
    print(f"device={device} train_clauses={len(tr_rows)} train_examples={len(tr)} "
          f"test_clauses={len(te_rows)} test_examples={len(te)} epochs={epochs}")
    t0 = time.time()

    if args.mode == "cv":
        sfx = f"{seed_sfx}{'_smoke' if args.smoke else ''}"
        res, epoch_curves, oof = [], [], []
        orig_lookup = tr_rows.set_index("clause_id")[TEXT].to_dict()
        for k in sorted(tr.cv_fold.unique()):
            a, b = tr[tr.cv_fold != k], tr[tr.cv_fold == k]
            print(f"fold {k}: train {len(a)} / val {len(b)}")
            m, tok, val_curve = train_one(make_model_tok, a, device, epochs, val_df=b)
            epoch_curves.append(val_curve)
            pred = generate(m, tok, b["input"].tolist(), device)
            originals = [orig_lookup[c] for c in b["clause_id"]]
            oof.append(b.assign(pred=pred, fold=k)[["clause_id", "fold", "task", "risk_level", "input", "target", "pred"]])
            pd.concat(oof).to_csv(f"{args.out}/cv_oof_predictions{sfx}.csv", index=False)
            breakdown = eval_by_task_and_risk_level(originals, b, pred)
            r = dict(fold=k, overall_rouge_l=float(np.mean([_rouge.score(t, p)["rougeL"].fmeasure
                                                            for t, p in zip(b["target"], pred)])), breakdown=breakdown)
            res.append(r)
            print("   ", {x: (round(v, 3) if isinstance(v, float) else v) for x, v in r.items() if x != "breakdown"}, flush=True)
        mean_curve = np.mean(epoch_curves, axis=0).tolist()
        best_epoch = int(np.argmax(mean_curve)) + 1
        out = dict(per_fold=res, mean_rouge_l=float(np.mean([r["overall_rouge_l"] for r in res])),
                   epoch_val_rouge_l=mean_curve, best_epoch=best_epoch,
                   hyperparams=dict(seed=SEED, lr=LR, epochs=epochs, batch=BATCH, lora_r=LORA_R))
        json.dump(out, open(f"{args.out}/cv_results{seed_sfx}{'_smoke' if args.smoke else ''}.json", "w"), indent=2)
        print(f"CV mean ROUGE-L {out['mean_rouge_l']:.3f}")
        print(f"mean val ROUGE-L per epoch: {[round(v, 3) for v in mean_curve]}")
        print(f"best_epoch (early-stop pick) = {best_epoch} -> re-run final with --epochs {best_epoch}")
    else:
        m, tok = train_one(make_model_tok, tr, device, epochs)
        pred = generate(m, tok, te["input"].tolist(), device)
        orig_lookup = te_rows.set_index("clause_id")[TEXT].to_dict()
        originals = [orig_lookup[c] for c in te["clause_id"]]
        breakdown = eval_by_task_and_risk_level(originals, te, pred)
        test_metrics = dict(overall_rouge_l=float(np.mean([_rouge.score(t, p)["rougeL"].fmeasure
                                                            for t, p in zip(te["target"], pred)])), breakdown=breakdown)
        sfx = seed_sfx + ("_smoke" if args.smoke else "")
        json.dump(dict(test=test_metrics), open(f"{args.out}/test_results{sfx}.json", "w"), indent=2)
        te.assign(pred=pred)[["clause_id", "task", "risk_level", "input", "target", "pred"]].to_csv(
            f"{args.out}/test_predictions{sfx}.csv", index=False)
        if not args.smoke and not args.no_save:
            m.save_pretrained(f"{args.out}/adapter"); tok.save_pretrained(f"{args.out}/adapter")
        print("TEST overall_rouge_l", round(test_metrics["overall_rouge_l"], 3))
        for task, tv in breakdown.items():
            print(f"  {task}: overall", {k: round(v, 3) if isinstance(v, float) else v for k, v in tv["overall"].items()})
            for lvl, lv in tv["by_risk_level"].items():
                print(f"    {lvl:8s}", {k: round(v, 3) if isinstance(v, float) else v for k, v in lv.items()})
    print(f"done in {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
