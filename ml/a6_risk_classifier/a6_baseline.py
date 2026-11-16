"""A6 baseline: TF-IDF (word + char n-grams) + class-weighted logistic regression.
Same recipe as a5_baseline.py, predicting final_risk_level (safe/caution/risky) instead
of clause type. Grouped CV uses the dataset's own cv_fold column (0-4, grouped by agreement).
Test is evaluated once, after CV.

Also fits a final model on ALL train rows and saves it to <out>/baseline_model.joblib -
this is the half of the A6 OR-ensemble (see backend/app/services/risk_classifier.py) that
catches risky clauses the fine-tuned DistilBERT misses, and vice versa."""
import os, sys
import numpy as np, pandas as pd, joblib
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, cohen_kappa_score

CSV = sys.argv[1] if len(sys.argv) > 1 else "/mnt/user-data/uploads/rental_dataset_labeled_v2.csv"
OUT = sys.argv[2] if len(sys.argv) > 2 else "a6_outputs"
SEED = 42
df = pd.read_csv(CSV, encoding="utf-8-sig")
tr = df[df.split == "train"].reset_index(drop=True)
te = df[df.split == "test"].reset_index(drop=True)
X, y = "normalized_clause", "final_risk_level"


def fit(a):
    """Fit word+char TF-IDF vectorizers and the classifier on `a`. Returns (word_vec, char_vec, model)."""
    w = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    c = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2)
    Xa = hstack([w.fit_transform(a[X]), c.fit_transform(a[X])]).tocsr()
    m = LogisticRegression(C=10, max_iter=3000, class_weight="balanced", random_state=SEED)
    m.fit(Xa, a[y])
    return w, c, m


def predict(w, c, m, b):
    Xb = hstack([w.transform(b[X]), c.transform(b[X])]).tocsr()
    return m.predict(Xb)


def fit_predict(a, b):
    w, c, m = fit(a)
    return predict(w, c, m, b)


folds = []
for k in range(5):
    a, b = tr[tr.cv_fold.astype(str) != str(k)], tr[tr.cv_fold.astype(str) == str(k)]
    p = fit_predict(a, b)
    folds.append((accuracy_score(b[y], p), f1_score(b[y], p, average="macro")))
folds = np.array(folds)
print("CV per-fold acc :", folds[:, 0].round(3))
print("CV per-fold mF1 :", folds[:, 1].round(3))
print(f"CV mean acc {folds[:,0].mean():.3f} / macro-F1 {folds[:,1].mean():.3f}")

# Test: reported once, for the baseline comparison only
w, c, m = fit(tr)
p = predict(w, c, m, te)
print(f"TEST acc {accuracy_score(te[y], p):.3f} / macro-F1 {f1_score(te[y], p, average='macro'):.3f} "
      f"/ kappa {cohen_kappa_score(te[y], p):.3f}")

# risky -> safe miss count: the error direction that matters most for this task.
risky_mask = te[y] == "risky"
risky_to_safe = int(((p == "safe") & risky_mask.to_numpy()).sum())
print(f"risky test rows: {int(risky_mask.sum())} | predicted safe (missed): {risky_to_safe}")

os.makedirs(OUT, exist_ok=True)
joblib.dump({"word_vectorizer": w, "char_vectorizer": c, "classifier": m, "classes": sorted(df[y].unique())},
            f"{OUT}/baseline_model.joblib")
print(f"saved final baseline (fit on all {len(tr)} train rows) to {OUT}/baseline_model.joblib")
