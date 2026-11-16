# A5 Code Review (read-only) — 2026-11-14

Scope: review-only, as requested. Nothing was edited, retrained, moved, or committed. All commands run were read-only (`git log`/`diff`/`status`, file reads, `pytest`, a `predict()` smoke test via the existing test suite, and a couple of read-only pandas checks to recompute numbers).

Working tree: clean, `git status` shows nothing pending — **the code on disk is exactly commit `0eb47c1 "A5: clause_classification done"`, which is already your latest/pushed state.** So "since Rental6" below really means *since commit `a7ac64d`* (the commit that generated the `a5_outputs/*.json` files you reported numbers from in that chat) *up to* `0eb47c1` (your current HEAD). That span covers everything you did in Antigravity.

---

## 1. What changed since Rental6 (commit `a7ac64d` → `0eb47c1`)

27 files changed. The A5-relevant ones:

| File | What changed |
|---|---|
| `ml/a5_clause_classifier/a5_train.py` | Purely additive: added `--seed` and `--no-save` CLI flags, and seed-suffixed output filenames (`cv_results_seed1.json` etc.). **No change to the training loop, loss, hyperparameters, or data loading** — the numbers you already have are still valid for the current script. |
| `backend/app/services/pipeline.py` | New `_normalize_for_classifier()` function: NFKC-normalizes text, strips stray Devanagari/Gujarati noise, collapses hard line-breaks, fixes a few recurring OCR typos ("shal!" → "shall", "licensce" → "licensee", stray "ta"/"ba"), and collapses repeated punctuation **before** text is sent to the DistilBERT model. This is new production-side cleanup that didn't exist at Rental6 — it narrows the gap between messy OCR text and the clean `normalized_clause` text the model was trained on. Pipeline also now hard-rejects scans with OCR confidence < 55 before wasting A5/A6/A7 on unreadable text. |
| `backend/app/services/segmentation.py` | Expanded a lot (new "bracket"/"brace"/"bracket_half" marker patterns, a `_longest_valid_chain` that tolerates a couple of OCR-skipped numbers, repeated-header/footer stripping, a closing-block cut-out). This is the fix for "OCR loses clause numbers" — partially successful, see Finding 4 below. |
| `backend/app/schemas.py`, `nyaya-simplify/types/index.ts`, `nyaya-simplify/constants/theme.ts` | **Fixed.** The old stub label set (`penalty`, `subletting`, `alterations`, `taxes`, 13 classes) has been replaced everywhere with the real 16-class taxonomy (`penalty_and_damages`, `subletting_and_assignment`, `alterations_and_fixtures`, `taxes_and_charges`, plus `lease_term`, `permitted_use_and_occupancy`, `renewal_option`). `CLAUSE_TYPE_LABELS` in `theme.ts` is typed as `Record<ClauseType, string>`, so TypeScript enforces all 16 keys are present — verified they are. This closes the exact gap your Rental6 chat flagged as "frontend label names need checking." |
| `backend/app/services/stubs.py` | `assess_risk()`'s placeholder text no longer has the `[STUB]` prefix (now reads like a real user-facing message: *"Risk assessment not available yet — the risk model (A6) is still being trained."*). `simplify()` now returns real `None` instead of a fake `"[STUB] <original text>"` string, with a comment explaining why (so raw OCR garbage never gets shown to the user as if it were a real simplified sentence). |
| `nyaya-simplify/services/api.ts` | Added `stripStub()` to turn `[STUB]`-prefixed or falsy values into `null → original_clause` fallback. Checked this against the `stubs.py` change above — it's safe: `stripStub` checks `!value` before calling `.startsWith`, so passing it a real `null` (from the new `simplify()`) doesn't crash. |
| `backend/app/routers/dev.py` | Added `POST /v1/dev/classify` — a manual single-clause test endpoint, gated behind `settings.enable_dev_endpoints` (confirmed in `main.py`). |
| `backend/app/config.py` | Added `clause_classifier: Literal["stub","real"]` and `clause_model_dir`. |
| `backend/ocr_ab_test.py` + `backend/ocr_ab_out/*.txt` | New diagnostic script: runs your real OCR pipeline on one photo across language/preprocess/PSM combinations and scores each by "known contract words found" / "% non-ASCII junk". This is aimed at the "garbled OCR on a camera photo, unexplained" issue from Rental6 — it gives you a repeatable way to find the best Tesseract settings for a bad photo, it doesn't *fix* OCR quality itself. One of the saved outputs (`eng__pre-True__psm4.txt`) still shows classic phone-photo OCR damage ("shal!", "bo refunded", "snail" for "shall", stray `“ ”` artifacts) — so this is an open area, not resolved, just now measurable. |
| `nyaya-simplify/screens/{processing,results}.tsx`, `theme.ts` | Global progress bar / coverage-tracking UI work — not A5-related, skimmed only. |

**Bottom line on "what changed":** this was a solid, non-destructive round of hardening. Nothing here invalidates your reported A5 numbers or breaks the training script's logic.

---

## 2. Findings

| # | File | Issue | Severity | Suggested fix |
|---|---|---|---|---|
| 1 | `ml/a5_clause_classifier/a5_outputs/cv_results.json`, and a fresh re-run of `a5_baseline.py` | Two CV numbers from the chat don't match the files: DistilBERT CV macro-F1 was reported as **0.805**, actual committed `cv_results.json` says **0.792** (mean_acc 0.824, std 0.055, per-fold 0.828/0.722/0.735/0.865/0.811). Baseline CV macro-F1 was reported as **0.795**, re-running `a5_baseline.py` gives **0.775** (mean_acc 0.809, per-fold 0.787/0.721/0.726/0.853/0.787) — this matches your own summary's "Rental6 rerun" figures (0.809/0.775), so 0.795 was from an even earlier, now-superseded run. Both tests' numbers (test acc/F1/kappa) matched exactly in both cases — only the two CV figures were stale. | **Should-fix (record-keeping, not code)** | Use **DistilBERT CV macro-F1 = 0.792** and **baseline CV macro-F1 = 0.775** in any report/slide. The comparison verdict is unchanged either way: DistilBERT edges the baseline by roughly 0.015–0.02, well inside the ±0.055 CV fold-to-fold std, so "comparable, small edge within noise" still holds — now on numbers reproduced from scratch rather than carried over from chat. |
| 2 | `backend/tests/test_api.py::test_full_flow_digital_pdf` | **Fails locally right now**: `assert res.ml_mode == "stub"` → actual `"real"`. Root cause: the test hardcodes an expectation of stub mode, but your local `backend/.env` currently has `NYAYA_ML_MODE=real` (you're running the real model), and `app/config.py`'s `settings` object is a module-level singleton read once at import — no test fixture resets it. This isn't a bug in A5 itself; it's a test-isolation gap that happens to surface *because* A5 is now wired to "real" mode in your dev environment. | **Should-fix** | Add a fixture in `conftest.py` that monkeypatches `settings.ml_mode`/`settings.clause_classifier` to `"stub"` for tests that assert on stub behavior (or drop/loosen that one assertion, since the rest of the test — clause counts, kinds, ids — all passed). |
| 3 | `backend/tests/test_ocr.py::test_ocr_then_segmentation_on_synthetic_photo[2.5-True]` | **Fails locally.** On a synthetically rotated (2.5°) + noisy rendering of the test agreement, OCR still extracts all the right content (the assertions on "25,000"/"terminate"/"7 days"/"sub-let" all pass), but `segment_pages()` returns clause numbers `[None, None, None]` instead of `["1","2","3"]`. This means the "numbered" strategy didn't recognize the markers under that noise level and segmentation silently fell back to the "That ..." strategy — which segments correctly **by content** but can't recover clause numbers. This is the one place where "OCR loses clause numbers" (your known open issue) is still live, now with a reproducible failing test. It is **not** a case of clauses merging into garbage — A5 still gets clean, correctly-split clause text, it just loses the clause number label shown in the UI. | **Should-fix, not a blocker** | Either loosen this specific assertion (accept that very noisy scans fall back to unnumbered segments, and lean on the existing user-facing warning that already fires: *"Clause numbering was not detected..."*), or extend `_longest_valid_chain`/the marker regexes to tolerate this noise level. Low urgency since A5's actual input text is unaffected. |
| 4 | `backend/requirements.txt`, `ml/a5_clause_classifier/requirements.txt` | No exact version pins for `torch`/`transformers` (just `torch`, `transformers`, or `>=` bounds). A fresh `pip install` months from now could silently pull a newer major version with different default behavior. | **Nice-to-have** | Pin exact versions (`torch==2.x.y`, `transformers==4.x.y`) once you're happy with the current setup, especially before handing the repo to a teammate or redeploying. |
| 5 | `backend/.env.example` | Lists the OCR keys but not `NYAYA_CLAUSE_CLASSIFIER` or `NYAYA_CLAUSE_MODEL_DIR`, even though `config.py` defines both and your own `.env` sets them. | **Nice-to-have** | Add both keys (with `stub`/`real` and a comment) to `.env.example` so a new machine/teammate knows they exist. |
| 6 | `ml/a5_clause_classifier/a5_train.py:29` | `set_seed()` explicitly sets `torch.use_deterministic_algorithms(False)`, with a comment that CPU/GPU kernels aren't all deterministic anyway. This is an honest, documented trade-off, not a bug — but it means "same seed" ≠ "bit-identical rerun." | **Note for the A10 report, no fix needed** | When you write up A5/A6 results, say "seeded but not bit-exact reproducible" rather than "fully reproducible." Your own seed-1-vs-seed-42 numbers (0.814 vs 0.802 macro-F1) already demonstrate the run-to-run spread is small and expected. |
| 7 | (positive finding, not a bug) | `backend/app/services/clause_classifier.py` reads label names from `model.config.id2label` at inference time rather than hardcoding a class list. Verified `backend/models/clause_classifier/config.json` has the correct 16-class `id2label` (alphabetical, 0–15). This means a label-order mismatch between training and serving — one of the riskiest classes of bug for a multi-class classifier — **cannot happen** here by construction. | — | No action. Worth keeping this pattern for A6. |

### Term check (since you said you're still learning some of this)
- **Leakage**: when information from the test (or validation) set accidentally influences training — e.g. fitting a vectorizer on all data instead of just the training fold. I checked for this specifically and found none: `a5_train.py`'s CV loop only ever trains on `train != fold k`, and the DistilBERT tokenizer isn't "fit" on data (it has a fixed pretrained vocabulary), so there's nothing to leak there. The baseline's `TfidfVectorizer` *is* refit inside each CV fold on the training rows only — correct.
- **Grouped CV**: splitting folds so that all clauses from the *same agreement* stay together in one fold, so the model is never tested on a near-duplicate of something it trained on. Confirmed `cv_fold` is used this way.
- **Singleton / thread lock** (in `clause_classifier.py`): the model is loaded into memory once, the first time it's needed, and a lock stops two simultaneous requests from triggering two loads at once. Confirmed implemented correctly (double-checked locking pattern).

---

## 3. Verified numbers

I recomputed these directly from the committed files rather than trusting the printed logs:

| Metric | Reported (Rental6 chat) | Recomputed from repo files | Match? |
|---|---|---|---|
| Test acc | 0.863 | 0.8630 (from `test_predictions.csv`, recomputed with sklearn) | ✅ exact |
| Test macro-F1 | 0.814 | 0.8141 | ✅ exact |
| Test kappa | 0.849 | 0.8494 | ✅ exact |
| CV mean macro-F1 (DistilBERT) | 0.805 | **0.792** (`cv_results.json`, per-fold: 0.828/0.722/0.735/0.865/0.811, std 0.055) | ❌ see Finding 1 |
| CV mean acc (DistilBERT) | *(not stated)* | 0.824 | — |
| CV mean macro-F1 (TF-IDF+LR baseline) | 0.795 | **0.775** (re-ran `a5_baseline.py`, per-fold mF1: 0.787/0.721/0.726/0.853/0.787) | ❌ see Finding 1 |
| CV mean acc (baseline) | *(not stated)* | 0.809 | — |
| Test acc / macro-F1 / kappa (baseline) | 0.822 / 0.758 / 0.804 | 0.822 / 0.758 / 0.804 | ✅ exact |
| Train/test split | 384/384 | 384 train / 73 test | ✅ |
| Risk label balance (train) | 292 safe / 68 caution / 24 risky | 292 / 68 / 24 | ✅ exact |
| Label sources | 9 gold / 178 verified / 33 corrected / 237 llm_checked | same | ✅ exact |

CV baseline (TF-IDF+LR) — **re-run and verified on 2026-11-14** (approved): `python a5_baseline.py rental_dataset_labeled_v2.csv` gives CV mean acc 0.809 / macro-F1 **0.775** (per-fold acc [0.805, 0.776, 0.753, 0.849, 0.859], per-fold mF1 [0.787, 0.721, 0.726, 0.853, 0.787]), and test acc 0.822 / macro-F1 0.758 / kappa 0.804. The test numbers match the summary exactly. The CV macro-F1 does **not** match the "0.795" figure from the chat — it matches the summary's own "Rental6 rerun" figures (0.809/0.775) instead, which is the more recent of the two numbers on file. **Use 0.775, not 0.795, as the baseline CV macro-F1 going forward.**

Full backend test suite: **25 passed, 2 failed** (Findings 2 and 3 above). `test_clause_classifier.py` (the A5-specific smoke test, 16 cases including 4 real held-out clauses) — **all pass**.

---

## 4. Verdict

**Start A6.** There is no blocker in A5: no leakage, no label-order mismatch, no broken inference path, and the real pipeline correctly classifies clean text (verified by the passing smoke tests). The two failing tests are both environment/edge-case issues that don't touch A5's correctness — one is a test hardcoding stub-mode that's stale now that your dev `.env` runs real mode, the other is a segmentation metadata gap under heavy synthetic noise that doesn't corrupt the text A5 actually sees. Everything else is a "later improvements" item per your own decision rule (version pinning, OCR-quality investigation, a cleaner CV number in the record).

---

## 5. Next 3–5 concrete steps

1. **Start A6** using `a5_train.py`'s structure as the template (see kickoff plan below).
2. Fix Finding 2 (test isolation) — 10-minute fix, prevents false "A5 is broken" alarms for anyone else running the suite.
3. Decide on Finding 3 (segmentation under heavy noise) — either loosen the test or leave it as a known limitation; low priority either way.
4. When you next write up results for A10, use **DistilBERT CV macro-F1 = 0.792** and **baseline CV macro-F1 = 0.775** (not 0.805 / 0.795).

---

## 6. A6 kickoff plan (risk classifier)

- **Reuse `a5_train.py`'s structure** almost as-is: same CSV, same `split`/`cv_fold` columns, same class-weighted cross-entropy approach, same fixed-hyperparameter discipline (nothing tuned on test). Swap `LABEL = "final_clause_type"` for `LABEL = "final_risk_level"` and the class list becomes `["safe", "caution", "risky"]`.
- **Class balance** (train, verified above): 292 safe / 68 caution / 24 risky — meaningfully more imbalanced than clause type was. Class-weighted loss is necessary, not optional, for `risky` to get any signal.
- **Label source**: there's no separate `llm_check_log.csv` in this repo (I searched; it isn't there) — `label_source` is a single shared column covering both `final_clause_type` and `final_risk_level` provenance (237 llm_checked / 178 human_verified / 33 human_corrected / 9 human_gold). Worth stating in the A10 report that risk labels carry the same provenance mix as clause-type labels, since there's no finer-grained split available.
- **Baseline first**: run a TF-IDF + logistic-regression baseline (same pattern as `a5_baseline.py`) before touching DistilBERT, same as A5.
- **Grouped CV + untouched test split**: reuse the exact same `cv_fold`/`split` columns — do not re-split.
- **Extra input per your own earlier guidance**: try concatenating `furnished | rent | deposit | clause` as model input, since several rubric rules (Master Doc §12) are ratio-based (e.g. deposit vs. rent), information the model can't infer from clause text alone.
- **Metrics to report**: macro-F1, per-class recall, full confusion matrix, and specifically the **risky→safe misclassification count** — that's the direction of error that actually matters (missing a risky clause is worse than over-flagging a safe one).
- **Tie labels to the rubric**: Master Doc §12 defines what "risky" means (so a reviewer can sanity-check the model isn't learning something spurious).
- **Backend wiring**: mirror `clause_classifier.py` — a `risk_classifier.py` service, a `NYAYA_RISK_CLASSIFIER` stub/real setting, loaded once behind a lock, reading `id2label` from the saved model config (same safe pattern as Finding 7 above).
- **A10 note**: exclude the 9 `human_gold` few-shot rows from any zero-shot LLM comparison, since those 9 were shown to the labeling LLM as examples.
