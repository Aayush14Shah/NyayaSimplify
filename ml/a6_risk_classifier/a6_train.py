"""A6 Risk Classifier: fine-tune distilbert-base-uncased (3 risk levels: safe/caution/risky).

Same script as a5_train.py, pointed at final_risk_level instead of final_clause_type.
See a5_clause_classifier/a5_train.py for the full design-rule comments; kept identical here.

Modes
  python a6_train.py cv     --model distilbert-base-uncased   # grouped 5-fold CV on train rows only
  python a6_train.py final  --model distilbert-base-uncased   # train on ALL train rows, evaluate test ONCE, save model
  add --smoke for an offline pipeline check with a tiny random model (numbers are meaningless)

Design rules
  * Input = normalized_clause, label = final_risk_level, split from `split`, folds from `cv_fold`.
  * Hyperparameters are fixed up front (below). Nothing is tuned on test, and no checkpoint
    is selected on test. The same fixed epoch count is used in CV and in the final run.
  * Class-weighted cross-entropy (inverse frequency, 'balanced' formula) to handle imbalance.
    Risk labels are far more imbalanced than clause type (292/68/24 in train) - standard
    balanced weighting is used, not extra manual upweighting (see claude/A6_design_notes.md).
  * Seeds fixed; runs on CPU if no GPU.
"""
import argparse, json, os, random, time
import numpy as np, pandas as pd, torch
from sklearn.metrics import (accuracy_score, f1_score, cohen_kappa_score,
                             classification_report, confusion_matrix)
from transformers import (AutoTokenizer, AutoModelForSequenceClassification,
                          DistilBertConfig, DistilBertForSequenceClassification,
                          BertTokenizerFast, get_linear_schedule_with_warmup)

SEED, LR, EPOCHS, BATCH, MAX_LEN, WARMUP, WD = 42, 5e-5, 10, 16, 256, 0.1, 0.01
TEXT, LABEL = "normalized_clause", "final_risk_level"


def set_seed(s):
    random.seed(s); np.random.seed(s); torch.manual_seed(s); torch.cuda.manual_seed_all(s)
    torch.use_deterministic_algorithms(False)  # CPU/GPU kernels are not all deterministic; seeds fix the rest


def load(csv):
    df = pd.read_csv(csv, encoding="utf-8-sig")
    df["cv_fold"] = df["cv_fold"].astype(str)
    classes = sorted(df[LABEL].unique())
    return df, classes


def build_model(args, classes, df):
    l2i = {c: i for i, c in enumerate(classes)}
    kw = dict(num_labels=len(classes), id2label=dict(enumerate(classes)), label2id=l2i)
    if args.smoke:  # offline check only: tiny random model + vocab built from the data
        vocab = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]"] + sorted({w for t in df[TEXT] for w in t.lower().split()})
        os.makedirs("/tmp/smoke_tok_a6", exist_ok=True)
        open("/tmp/smoke_tok_a6/vocab.txt", "w", encoding="utf-8").write("\n".join(vocab))
        tok = BertTokenizerFast("/tmp/smoke_tok_a6/vocab.txt")
        cfg = DistilBertConfig(vocab_size=len(vocab), dim=32, hidden_dim=64, n_layers=1, n_heads=2, **kw)
        return tok, (lambda: DistilBertForSequenceClassification(cfg))
    tok = AutoTokenizer.from_pretrained(args.model)
    return tok, (lambda: AutoModelForSequenceClassification.from_pretrained(args.model, **kw))


def encode(tok, texts):
    return tok(list(texts), truncation=True, max_length=MAX_LEN, padding=True, return_tensors="pt")


def predict_logits(model, tok, texts, device, bs=32):
    model.eval(); out = []
    with torch.no_grad():
        for i in range(0, len(texts), bs):
            b = {k: v.to(device) for k, v in encode(tok, texts[i:i + bs]).items()}
            out.append(model(**b).logits.cpu())
    return torch.cat(out)


def train_one(make_model, tok, tr_df, classes, device, epochs, val_df=None):
    """val_df (optional): a held-out slice of TRAIN (never test) to track per-epoch
    val macro-F1 for early-stop epoch selection. Returns (model, val_curve) when given,
    else just model."""
    set_seed(SEED)
    l2i = {c: i for i, c in enumerate(classes)}
    y = np.array([l2i[c] for c in tr_df[LABEL]])
    counts = np.bincount(y, minlength=len(classes)).astype(float)
    w = torch.tensor(len(y) / (len(classes) * np.maximum(counts, 1)), dtype=torch.float, device=device)
    loss_fn = torch.nn.CrossEntropyLoss(weight=w)
    model = make_model().to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=WD)
    steps = epochs * int(np.ceil(len(y) / BATCH))
    sch = get_linear_schedule_with_warmup(opt, int(WARMUP * steps), steps)
    texts = tr_df[TEXT].tolist()
    g = torch.Generator().manual_seed(SEED)
    val_curve = []
    for ep in range(epochs):
        model.train(); perm = torch.randperm(len(y), generator=g).tolist(); tot = 0
        for i in range(0, len(y), BATCH):
            idx = perm[i:i + BATCH]
            b = {k: v.to(device) for k, v in encode(tok, [texts[j] for j in idx]).items()}
            loss = loss_fn(model(**b).logits, torch.tensor(y[idx], device=device))
            loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step(); sch.step(); opt.zero_grad(); tot += loss.item() * len(idx)
        msg = f"    epoch {ep + 1}/{epochs} train loss {tot / len(y):.4f}"
        if val_df is not None:
            vp = [classes[i] for i in predict_logits(model, tok, val_df[TEXT].tolist(), device).argmax(1)]
            vf1 = f1_score(val_df[LABEL], vp, average="macro", labels=classes, zero_division=0)
            val_curve.append(vf1)
            msg += f" val macro-F1 {vf1:.4f}"
        print(msg, flush=True)
    return (model, val_curve) if val_df is not None else model


def metrics(y_true, y_pred, classes):
    return dict(acc=accuracy_score(y_true, y_pred),
                macro_f1=f1_score(y_true, y_pred, average="macro", labels=classes, zero_division=0),
                kappa=cohen_kappa_score(y_true, y_pred))


def risky_to_safe_count(y_true, y_pred):
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    return int(((y_true == "risky") & (y_pred == "safe")).sum())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["cv", "final"])
    ap.add_argument("--csv", default="rental_dataset_labeled_v2.csv")
    ap.add_argument("--model", default="distilbert-base-uncased")
    ap.add_argument("--out", default="a6_outputs")
    ap.add_argument("--smoke", action="store_true")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--no-save", action="store_true", help="final mode: skip saving the model folder")
    ap.add_argument("--epochs", type=int, default=None,
                     help="override the fixed epoch count (e.g. the best_epoch picked by a prior cv run's "
                          "early-stop curve). Default: EPOCHS=%d for both modes." % EPOCHS)
    ap.add_argument("--start-fold", type=int, default=0,
                     help="cv mode: resume after an interruption, skipping folds before this index. "
                          "Reads already-completed folds' results back from cv_partial<sfx>.json "
                          "and cv_oof_predictions<sfx>.csv in --out (both written incrementally after "
                          "every fold, so a kill mid-run only costs the in-progress fold).")
    args = ap.parse_args()
    global SEED
    SEED = args.seed
    seed_sfx = "" if args.seed == 42 else f"_seed{args.seed}"
    epochs = 1 if args.smoke else (args.epochs or EPOCHS)
    os.makedirs(args.out, exist_ok=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    df, classes = load(args.csv)
    tr = df[df.split == "train"].reset_index(drop=True)
    te = df[df.split == "test"].reset_index(drop=True)
    tok, make_model = build_model(args, classes, df)
    print(f"device={device} train={len(tr)} test={len(te)} classes={len(classes)} epochs={epochs}")
    t0 = time.time()

    if args.mode == "cv":
        sfx = f"{seed_sfx}{'_smoke' if args.smoke else ''}"
        oof_path = f"{args.out}/cv_oof_predictions{sfx}.csv"
        partial_path = f"{args.out}/cv_partial{sfx}.json"
        if args.start_fold > 0:
            prior = json.load(open(partial_path))
            res, epoch_curves = prior["per_fold"], prior["epoch_curves"]
            oof = [pd.read_csv(oof_path)]
            print(f"resuming from fold {args.start_fold}: loaded {len(res)} completed fold(s) from {partial_path}")
        else:
            res, oof, epoch_curves = [], [], []
        for k in sorted(tr.cv_fold.unique()):
            if int(k) < args.start_fold:
                continue
            a, b = tr[tr.cv_fold != k], tr[tr.cv_fold == k]
            print(f"fold {k}: train {len(a)} / val {len(b)}")
            m, val_curve = train_one(make_model, tok, a, classes, device, epochs, val_df=b)
            epoch_curves.append(val_curve)
            pred = [classes[i] for i in predict_logits(m, tok, b[TEXT].tolist(), device).argmax(1)]
            oof.append(b.assign(pred=pred, fold=k)[["clause_id", "fold", TEXT, LABEL, "pred", "label_source"]])
            pd.concat(oof).to_csv(oof_path, index=False)
            r = metrics(b[LABEL], pred, classes); r["fold"] = k
            r["risky_to_safe"] = risky_to_safe_count(b[LABEL], pred)
            res.append(r)
            json.dump(dict(per_fold=res, epoch_curves=epoch_curves), open(partial_path, "w"))
            print("   ", {x: round(v, 3) if not isinstance(v, str) else v for x, v in r.items()}, flush=True)
        # Early-stop epoch selection: mean per-epoch val macro-F1 across folds (train-only, test never touched).
        mean_curve = np.mean(epoch_curves, axis=0).tolist()
        best_epoch = int(np.argmax(mean_curve)) + 1
        out = dict(per_fold=res,
                   mean_acc=float(np.mean([r["acc"] for r in res])),
                   mean_macro_f1=float(np.mean([r["macro_f1"] for r in res])),
                   std_macro_f1=float(np.std([r["macro_f1"] for r in res])),
                   total_risky_to_safe=int(sum(r["risky_to_safe"] for r in res)),
                   epoch_val_macro_f1=mean_curve,
                   best_epoch=best_epoch,
                   hyperparams=dict(seed=SEED, lr=LR, epochs=epochs, batch=BATCH, max_len=MAX_LEN))
        json.dump(out, open(f"{args.out}/cv_results{seed_sfx}{'_smoke' if args.smoke else ''}.json", "w"), indent=2)
        print(f"CV mean acc {out['mean_acc']:.3f} / macro-F1 {out['mean_macro_f1']:.3f} (std {out['std_macro_f1']:.3f}) "
              f"| risky->safe misses: {out['total_risky_to_safe']}")
        print(f"mean val macro-F1 per epoch: {[round(v, 3) for v in mean_curve]}")
        print(f"best_epoch (early-stop pick) = {best_epoch} -> re-run final with --epochs {best_epoch}")
    else:
        m = train_one(make_model, tok, tr, classes, device, epochs)
        logits = predict_logits(m, tok, te[TEXT].tolist(), device)
        pred = [classes[i] for i in logits.argmax(1)]
        rep = classification_report(te[LABEL], pred, labels=classes, output_dict=True, zero_division=0)
        cm = confusion_matrix(te[LABEL], pred, labels=classes)
        test_metrics = metrics(te[LABEL], pred, classes)
        test_metrics["risky_to_safe"] = risky_to_safe_count(te[LABEL], pred)
        out = dict(test=test_metrics, per_class=rep, classes=classes,
                   confusion_matrix=cm.tolist())
        sfx = seed_sfx + ("_smoke" if args.smoke else "")
        json.dump(out, open(f"{args.out}/test_results{sfx}.json", "w"), indent=2)
        te.assign(pred=pred)[["clause_id", TEXT, LABEL, "pred", "label_source"]].to_csv(
            f"{args.out}/test_predictions{sfx}.csv", index=False)
        if not args.smoke and not args.no_save:
            m.save_pretrained(f"{args.out}/model"); tok.save_pretrained(f"{args.out}/model")
        print("TEST", {k: round(v, 3) if isinstance(v, float) else v for k, v in out["test"].items()})
    print(f"done in {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
