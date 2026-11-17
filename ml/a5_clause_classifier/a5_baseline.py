"""A5 baseline: TF-IDF (word + char n-grams) + class-weighted logistic regression.
Grouped CV uses the dataset's own cv_fold column (0-4, grouped by agreement).
Test is evaluated once, after CV."""
import sys, json
import numpy as np, pandas as pd
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, cohen_kappa_score

CSV = sys.argv[1] if len(sys.argv) > 1 else "/mnt/user-data/uploads/rental_dataset_labeled_v2.csv"
SEED = 42
df = pd.read_csv(CSV, encoding="utf-8-sig")
tr = df[df.split == "train"].reset_index(drop=True)
te = df[df.split == "test"].reset_index(drop=True)
X, y = "normalized_clause", "final_clause_type"


def fit_predict(a, b):
    w = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    c = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2)
    Xa = hstack([w.fit_transform(a[X]), c.fit_transform(a[X])]).tocsr()
    Xb = hstack([w.transform(b[X]), c.transform(b[X])]).tocsr()
    m = LogisticRegression(C=10, max_iter=3000, class_weight="balanced", random_state=SEED)
    m.fit(Xa, a[y])
    return m.predict(Xb)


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
p = fit_predict(tr, te)
print(f"TEST acc {accuracy_score(te[y], p):.3f} / macro-F1 {f1_score(te[y], p, average='macro'):.3f} "
      f"/ kappa {cohen_kappa_score(te[y], p):.3f}")


"""
1. Loads the CSV and splits it into 384 train and 73 test rows using the split column.
2. Turns each clause into numbers (TF-IDF). It scores words and 2-word phrases, and also 2-5 letter fragments. Words that are distinctive for a clause (such as “sublet” or “arbitration”) get high scores, and common words get low ones.
3. Fits a logistic regression on those numbers. class_weight="balanced" makes rare clause types count more.
4. Runs the 5-fold grouped CV using cv_fold. In each round it trains on four folds, scores the fifth, and refits the vectorizer on the training part only. The held-out fold’s vocabulary never leaks in.
5. Fits once on all train rows and scores test once, which is the last output line.
"""