"""A5 Clause Classifier: fine-tune distilbert-base-uncased (16 clause types).

Modes
  python a5_train.py cv     --model distilbert-base-uncased   # grouped 5-fold CV on train rows only
  python a5_train.py final  --model distilbert-base-uncased   # train on ALL train rows, evaluate test ONCE, save model
  add --smoke for an offline pipeline check with a tiny random model (numbers are meaningless)

Design rules
  * Input = normalized_clause, label = final_clause_type, split from `split`, folds from `cv_fold`.
  * Hyperparameters are fixed up front (below). Nothing is tuned on test, and no checkpoint
    is selected on test. The same fixed epoch count is used in CV and in the final run.
  * Class-weighted cross-entropy (inverse frequency, 'balanced' formula) to handle imbalance.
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
TEXT, LABEL = "normalized_clause", "final_clause_type"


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
        os.makedirs("/tmp/smoke_tok", exist_ok=True)
        open("/tmp/smoke_tok/vocab.txt", "w").write("\n".join(vocab))
        tok = BertTokenizerFast("/tmp/smoke_tok/vocab.txt")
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


def train_one(make_model, tok, tr_df, classes, device, epochs):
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
    for ep in range(epochs):
        model.train(); perm = torch.randperm(len(y), generator=g).tolist(); tot = 0
        for i in range(0, len(y), BATCH):
            idx = perm[i:i + BATCH]
            b = {k: v.to(device) for k, v in encode(tok, [texts[j] for j in idx]).items()}
            loss = loss_fn(model(**b).logits, torch.tensor(y[idx], device=device))
            loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step(); sch.step(); opt.zero_grad(); tot += loss.item() * len(idx)
        print(f"    epoch {ep + 1}/{epochs} train loss {tot / len(y):.4f}", flush=True)
    return model


def metrics(y_true, y_pred, classes):
    return dict(acc=accuracy_score(y_true, y_pred),
                macro_f1=f1_score(y_true, y_pred, average="macro", labels=classes, zero_division=0),
                kappa=cohen_kappa_score(y_true, y_pred))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["cv", "final"])
    ap.add_argument("--csv", default="rental_dataset_labeled_v2.csv")
    ap.add_argument("--model", default="distilbert-base-uncased")
    ap.add_argument("--out", default="a5_outputs")
    ap.add_argument("--smoke", action="store_true")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--no-save", action="store_true", help="final mode: skip saving the model folder")
    args = ap.parse_args()
    global SEED
    SEED = args.seed
    seed_sfx = "" if args.seed == 42 else f"_seed{args.seed}"
    epochs = 1 if args.smoke else EPOCHS
    os.makedirs(args.out, exist_ok=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    df, classes = load(args.csv)
    tr = df[df.split == "train"].reset_index(drop=True)
    te = df[df.split == "test"].reset_index(drop=True)
    tok, make_model = build_model(args, classes, df)
    print(f"device={device} train={len(tr)} test={len(te)} classes={len(classes)} epochs={epochs}")
    t0 = time.time()

    if args.mode == "cv":
        res, oof = [], []
        for k in sorted(tr.cv_fold.unique()):
            a, b = tr[tr.cv_fold != k], tr[tr.cv_fold == k]
            print(f"fold {k}: train {len(a)} / val {len(b)}")
            m = train_one(make_model, tok, a, classes, device, epochs)
            pred = [classes[i] for i in predict_logits(m, tok, b[TEXT].tolist(), device).argmax(1)]
            oof.append(b.assign(pred=pred, fold=k)[["clause_id", "fold", TEXT, LABEL, "pred", "label_source"]])
            pd.concat(oof).to_csv(f"{args.out}/cv_oof_predictions{seed_sfx}{'_smoke' if args.smoke else ''}.csv", index=False)
            r = metrics(b[LABEL], pred, classes); r["fold"] = k; res.append(r)
            print("   ", {x: round(v, 3) if not isinstance(v, str) else v for x, v in r.items()}, flush=True)
        out = dict(per_fold=res,
                   mean_acc=float(np.mean([r["acc"] for r in res])),
                   mean_macro_f1=float(np.mean([r["macro_f1"] for r in res])),
                   std_macro_f1=float(np.std([r["macro_f1"] for r in res])),
                   hyperparams=dict(seed=SEED, lr=LR, epochs=epochs, batch=BATCH, max_len=MAX_LEN))
        json.dump(out, open(f"{args.out}/cv_results{seed_sfx}{'_smoke' if args.smoke else ''}.json", "w"), indent=2)
        print(f"CV mean acc {out['mean_acc']:.3f} / macro-F1 {out['mean_macro_f1']:.3f} (std {out['std_macro_f1']:.3f})")
    else:
        m = train_one(make_model, tok, tr, classes, device, epochs)
        logits = predict_logits(m, tok, te[TEXT].tolist(), device)
        pred = [classes[i] for i in logits.argmax(1)]
        rep = classification_report(te[LABEL], pred, labels=classes, output_dict=True, zero_division=0)
        cm = confusion_matrix(te[LABEL], pred, labels=classes)
        out = dict(test=metrics(te[LABEL], pred, classes), per_class=rep, classes=classes,
                   confusion_matrix=cm.tolist())
        sfx = seed_sfx + ("_smoke" if args.smoke else "")
        json.dump(out, open(f"{args.out}/test_results{sfx}.json", "w"), indent=2)
        te.assign(pred=pred)[["clause_id", TEXT, LABEL, "pred", "label_source"]].to_csv(
            f"{args.out}/test_predictions{sfx}.csv", index=False)
        if not args.smoke and not args.no_save:
            m.save_pretrained(f"{args.out}/model"); tok.save_pretrained(f"{args.out}/model")
        print("TEST", {k: round(v, 3) for k, v in out["test"].items()})
    print(f"done in {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()