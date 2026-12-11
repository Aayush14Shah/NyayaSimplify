# NyayaSimplify: Machine Learning track (A1, A2, A5, A6, A7, A7b, A10)

This folder holds everything that **builds the data and trains or evaluates the models**. The backend
(`backend/`) only *loads* what is produced here. Module codes (A1, A2, ...) come from
[docs/NyayaSimplify_Module_Priority_Guide.md](../docs/NyayaSimplify_Module_Priority_Guide.md) §4. The design rationale
comes from [docs/NyayaSimplify_Master_Project_Document.md](../docs/NyayaSimplify_Master_Project_Document.md) (cited below as
"Master Doc §N").

> Back to the project overview: [../README.md](../README.md) · Backend wiring: [../backend/README.md](../backend/README.md)

---

## Contents

1. [Folder map](#1-folder-map)
2. [The shared rules every ML step obeys](#2-the-shared-rules-every-ml-step-obeys)
3. [Phase 1: A1 data collection](#3-phase-1-a1-data-collection)
4. [Phase 2: A2 dataset generation (LLM labelling + human review)](#4-phase-2-a2-dataset-generation)
5. [Phase 3a: A5 clause-type classifier](#5-phase-3a-a5-clause-type-classifier)
6. [Phase 3b: A6 risk classifier](#6-phase-3b-a6-risk-classifier)
7. [Phase 3c: A7 simplification model](#7-phase-3c-a7-simplification-model)
8. [Phase 3d: A7b risk-explanation generator](#8-phase-3d-a7b-risk-explanation-generator)
9. [Phase 5: A10 zero-shot baseline and evaluation](#9-phase-5-a10-zero-shot-baseline-and-evaluation)
10. [Results at a glance](#10-results-at-a-glance)
11. [Concepts explained (what, where used, why, when to use)](#11-concepts-explained)
12. [How to reproduce](#12-how-to-reproduce)
13. [Known limitations and honest caveats](#13-known-limitations-and-honest-caveats)

---

## 1. Folder map

| Path | Module | What it is |
|---|---|---|
| `data/archive/` | A1 | The raw clause spreadsheet (`rental_dataset_master.csv`, 309 rows) and its two derivatives, plus the two notebooks that profiled and filtered it. Kept for provenance only. |
| `A2_labeling/` | A2 | Gemini few-shot labelling pipeline: `run_labeling.py`, `prompt_builder.py`, `schema.py`, `gemini_client.py`, `pii_guard.py`, `rubric.json`, `fewshot_examples.json`, `export_results.py`. |
| `A2_labeling/archive/` | A2 | `build_review_queue.py` (human-review queue + audits) and `merge_and_report.py` (merge reviews, QA report). **Archived on purpose. See the warning in §4.6.** |
| `A2_labeling/exports/rental_dataset_labeled_v2.csv` | A2 | **The canonical dataset.** Every model trains on this file and nothing else. |
| `A2_labeling/exports/qa_report_p3-lite.md` | A2 | The labelling QA report (kappa, accuracy, class balance, readability). |
| `a5_clause_classifier/` | A5 | `a5_train.py` (DistilBERT), `a5_baseline.py` (TF-IDF + LR), `a5_outputs/` (CV/test results, predictions). |
| `a6_risk_classifier/` | A6 | `a6_train.py`, `a6_baseline.py`, `a6_ensemble.py`, `a6_gemini_eval.py`, `a6_outputs/`. |
| `a7_simplification/` | A7 | `a7_train.py`, `A7_Colab_Training.ipynb`, `a7_rescore.py`, `a7_readability_check.py`, `a7_outputs/adapter/` (the LoRA adapter config + [model card](a7_simplification/a7_outputs/adapter/README.md)). |
| `a7b_risk_explainer/` | A7b | `a7b_train.py`, `A7b_Colab_Training.ipynb`. |
| `a10_zero_shot_eval/` | A10 | `a10_classify_eval.py`, `a10_simplify_eval.py`, `a10_outputs/`. |

Trained weights (`model.safetensors`, `adapter_model.safetensors`, the downloaded `distilbert-base-uncased/` folder)
are **gitignored**. See [backend/README.md › Model weights](../backend/README.md#model-weights-why-a-fresh-clone-defaults-to-stub).

---

## 2. The shared rules every ML step obeys

These come from Master Doc §3, §8 and §19, and the code enforces them in many places:

| Rule | Why | Where it is enforced |
|---|---|---|
| **Golden rule:** `original_clause` is always real text extracted from a real agreement. Only labels and simplifications are AI-assisted. | If the model were trained on AI-invented clauses labelled by another AI, the whole evaluation would be circular and worthless (Master Doc §3). | Dataset curation. `backend/sample_texts/synthetic_agreement.txt` is explicitly a *test fixture only*. |
| **Residential, Gujarat only.** | Commercial leases and other states have different norms, so a "risky" baseline is only valid where it was measured. | `data/archive/residential_filter_and_clause_mapping.ipynb` drops non-residential rows. `rubric.json` norms are Gujarat-derived. |
| **Redact before anything leaves the machine.** Names, addresses, flat numbers, Aadhaar/PAN, phone and pincodes become placeholders. Amounts and dates stay. | Privacy, and the dataset's legal defensibility (consent is recorded as "Not Obtainable" for public-sourced documents). | Manual redaction during A1, then `A2_labeling/pii_guard.py` refuses to send any clause that still matches a PII pattern. |
| **Split by `agreement_id`, never at random.** | Clauses from one agreement share a template. A random split leaks near-duplicates into the test set and inflates scores. See [§11.2](#112-grouped-split-and-data-leakage). | The `split` and `cv_fold` columns of the v2 CSV. |
| **Hyperparameters fixed up front; the test set is used once.** | Tuning on the test set turns it into a second training set and the reported number stops meaning anything. | Every `*_train.py` docstring, under "Design rules". |

---

## 3. Phase 1: A1 data collection

**What:** turn real rental agreements into one row per clause in a spreadsheet.
**When:** weeks 1–2 of the plan (Aug–Sep 2026). The profiling notebooks were committed on 2026-09-24.
**Where:** 19 real residential leave-and-licence / rental agreements from **8 Gujarat districts**: Ahmedabad (145
clauses), Vadodara (113), Surat (62), Jamnagar (47), Rajkot (32), Gandhinagar (22), Bharuch (19) and Kheda (17).
**Why manual:** Master Doc §8.2 says "don't automate this step; too few, too varied documents for automated
extraction to be reliable."

How it was executed:

1. Each agreement was redacted and its clauses copied into `rental_dataset_master.csv`, using the 25-column format of
   Master Doc §11 (agreement metadata, `original_clause`, obligation fields, `personal_data_removed`, `consent_status`, …).
2. `nyayasimplify_dataset_preprocessing.ipynb` profiled the sheet: missing values, clauses per agreement (to catch
   under- or over-extraction), how fragmented the free-text `clause_category` column was, rent/deposit/notice
   distributions, clause-length outliers (very short = mis-segmented, very long = merged clauses), and a PII scan
   that prints only IDs, never text.
3. `residential_filter_and_clause_mapping.ipynb` dropped anything not clearly residential, then mapped the free-text
   categories onto the **fixed 16-class taxonomy** (explicit map + keyword fallback, and anything unmatched goes to `other`).
4. **Taxonomy change (2026-10-02):** the planned class `registration_and_stamp_duty` had **zero** real examples.
   Gujarat residential agreements are executed on e-stamp paper and notarised, so stamp duty is printed on the
   certificate rather than written as a clause. It was replaced with **`lease_term`**, which appears in almost every
   agreement. Stamp duty moved to a rule table in the app (R12) instead (Master Doc §3, §9.2).
5. A grouped train/test split was added (`..._split.csv`): **15 agreements train / 4 agreements test**. The test
   agreements are GJ-VADODARA-2019-019, GJ-VADODARA-2021-020, GJ-VADODARA-2023-006 and GJ-AHMEDABAD-2021-026.
   Near-duplicate clauses were tagged (`near_duplicate_of`).

**The 16 classes:** rent_payment, security_deposit, maintenance, utilities, termination, notice_period,
subletting_and_assignment, inspection, alterations_and_fixtures, taxes_and_charges, dispute_resolution,
penalty_and_damages, lease_term, permitted_use_and_occupancy, renewal_option, other. Generic boilerplate (nuisance,
pets, quiet possession, …) is deliberately folded into `other` (Master Doc §9.2 note).

**Final volume:** 457 clauses (422 English, 35 Gujarati). 384 train / 73 test. Mean clause length is about 38 words.
The Master Doc's provisional target ("250–300 real clauses, scaled to 500–600 with synthetic variations") was met
with **real clauses only**. No synthetic augmentation was used, which keeps the golden rule intact.

---

## 4. Phase 2: A2 dataset generation

**What:** for each real clause, produce `risk_level`, `risk_reason`, `consequence`, three simplifications
(`level_teen`, `level_adult`, `level_senior`), an independent clause-type opinion, and an English translation for
Gujarati clauses. Then have humans check them.
**When:** October to early November 2026. Rubric v2.1 was approved 2026-10-05, the few-shot prompt and Gemini integration
landed 2026-10-07, and the review and QA scripts on 2026-11-03.
**Why an LLM:** hand-writing about 1,400 simplifications and 457 risk explanations would take far too long. Master Doc §9
allows LLM assistance **provided every output is reviewable and a sample is human-checked**.
**Model:** `gemini-3.5-flash-lite` (`A2_labeling/config.py`).

### 4.1 The prompt: five of Master Doc §10's seven upgrades, implemented

Master Doc §10 lists seven techniques that beat plain zero-shot labelling. This is what `prompt_builder.py` and
`run_labeling.py` actually do:

| # | Technique (Master Doc §10) | Implementation |
|---|---|---|
| 1 | **Rubric-anchored prompting** | `rubric.json` (v2.1, *derived from the 383 train-split rows only*) is written into the system instruction. It holds the label definitions, observed **norms** (notice 30 days in 12/15 agreements, deposit ≤ 2× rent in 12/14, lease 11 months in 10/15, …), general rules ("one-sided power moves the label up one level", "vague wording is at least caution", …) and a per-category safe/caution/risky table. |
| 2 | **Few-shot** | `fewshot_examples.json`: 9 team-reviewed examples, 3 safe / 3 caution / 3 risky, 9 different categories, 1 Gujarati, **all from the train split**, labels interleaved so no class clusters at the end. |
| 3 | **Chain-of-thought** | The JSON schema puts `reasoning` *before* `risk_level`. `schema.reasoning_came_first()` checks the returned key order and logs a warning if the model decided first and justified afterwards. |
| 4 | **Structured-output validation** | `schema.py` (Pydantic) defines the exact contract: enum values, non-blank text, and a mandatory translation for non-English clauses. An invalid answer is **re-prompted with the error message** up to `MAX_SCHEMA_RETRIES = 2` times. |
| 5 | **Self-consistency voting** | 1 main pass at **temperature 0.0** plus `N_EXTRA_VOTES = 1` risk-only vote at **temperature 0.7**. Disagreement sets `vote_agreement = "1 of 2"` and routes the row to human review. See [§11.9](#119-self-consistency-voting). |
| 6 | **Active learning for review** | Instead of a purely random 25–30% sample, the review queue prioritises rows the model or the votes were unsure about, plus automatic audits (below). |
| 7 | Data augmentation | **Not used**, deliberately, so that every training row stays real (golden rule). |

The context block sent with each clause also carries agreement-level facts the rubric needs: the human clause type,
`furnished_status`, monthly rent, deposit and notice period. That lets rules such as "deposit > 2× rent" be applied.

### 4.2 Safety and robustness in the runner

* **PII guard** (`pii_guard.py`): regexes for Aadhaar, PAN, Indian mobile numbers, email, and leftover English and
  Gujarati religion/age fields. A matching clause is **not sent**; it is logged as `blocked_pii` until it is redacted.
* **Resumable cache**: every call is appended to `cache/labels.jsonl`, keyed by `(clause_id, kind, prompt_version)`.
  Ctrl+C is safe, and changing the prompt wording means bumping `PROMPT_VERSION` (`p3-lite`) so stale labels are never reused.
* **Rate limiting and retries** (`gemini_client.py`): request pacing (`GEMINI_RPM`, default 12/min), exponential
  backoff with jitter on 429/5xx (2, 4, 8, 16, 32 s), and a clean stop on daily-quota exhaustion.
* **Pilot first**: `--pilot` labels 25 train rows (one per category, ≥2 Gujarati, no few-shot or near-duplicate rows) so
  the prompt can be judged before spending the full quota.

### 4.3 Human review (`archive/build_review_queue.py`)

The queue contained:

1. **Every test row** (73). The test set is the exam paper, so its labels must be human-checked.
2. Every row flagged `ambiguous`, low-confidence, with a vote disagreement, or with a clause-type disagreement.
3. Rows caught by cheap **audits**:
   * `audit_keyword`: labelled *safe* but the clause contains a danger word (lock-in, forfeit, deduct, "at any time",
     "without notice", penalty, … and Gujarati equivalents).
   * `audit_term`: the simplification uses a word (deposit, penalty, interest, refund, evict, …) the clause never says, which suggests an invented fact.
   * `audit_number`: the simplification contains a number not present in the clause.
4. A **blind random sample** of unflagged train rows (selected by a fixed hash of `clause_id`, so it is reproducible).
   This gives the honest accuracy estimate for rows nobody reads.

### 4.4 QA results ([exports/qa_report_p3-lite.md](A2_labeling/exports/qa_report_p3-lite.md))

| Measure | Value |
|---|---|
| Rows human-reviewed | 211 of 457 (all 73 test rows + 138 train rows) |
| Model-vs-reviewer **Cohen's kappa** on risk | **0.65** ("substantial"); quadratic-weighted kappa **0.76** |
| Accuracy on the blind random sample | 94% (95% Wilson interval 84–98%), the estimate quoted for the 237 rows nobody read |
| Accuracy on the test split | 85% (75–91%) |
| Vote split vs unanimous | split rows 54% correct vs unanimous rows 88%, so the votes *do* predict mistakes |
| Best-performing audits | `audit_keyword` 50% error rate, `vote_disagreement` 46%, `ambiguous` 42%; `random_sample` only 6% |
| Dangerous errors (model said *safe*, truth *risky*) | 1 |
| Clause type: model agrees with human mapping | 430/448 (96%) |
| Simplified text needing edits (on reviewed, mostly flagged rows) | 49% |
| Flesch-Kincaid grade: original → teen / adult / senior | 14.1 → 5.6 / 11.3 / 7.9 |

### 4.5 The final dataset: `rental_dataset_labeled_v2.csv`

457 rows, 64 columns. Models train on the **`final_*` columns** (the human-corrected values), never on the raw LLM columns.

| `label_source` | Rows | Meaning |
|---|---|---|
| `human_gold` | 9 | The hand-written few-shot examples |
| `human_verified` | 178 | A reviewer confirmed the label |
| `human_corrected` | 33 | A reviewer changed the label |
| `llm_checked` | 237 | Unflagged train rows. Not read line by line by a team member; quality estimated by the blind sample (about 94%) |

Class balance (risk): **safe 345 / caution 84 / risky 28** (train 292/68/24, test 53/16/4). Thin clause classes (<15
train rows): dispute_resolution, penalty_and_damages, renewal_option, subletting_and_assignment, taxes_and_charges.
`cv_fold` (0–4, grouped by agreement) is stored in the file so every model uses **identical folds**.

### 4.6 ⚠ Do not re-run `archive/merge_and_report.py`

That script produced v1 (`rental_dataset_labeled.csv`) from the review queue. **v2 was corrected by hand after
that**, including later audit passes. Re-running the merge would overwrite those corrections. This is why the script
lives in `archive/`.

---

## 5. Phase 3a: A5 clause-type classifier

**Task:** `normalized_clause` → one of 16 `final_clause_type` labels.
**When:** 2026-11-12 to 2026-11-14. **Where trained:** locally (CPU works; about 66M parameters).
**Code:** [a5_clause_classifier/a5_train.py](a5_clause_classifier/a5_train.py), [a5_baseline.py](a5_clause_classifier/a5_baseline.py).

### Why DistilBERT? (Master Doc §13)

Clause typing is a *language-understanding* problem. The same clause type can be worded many ways, so a fine-tuned
transformer is the natural choice. DistilBERT keeps about 97% of BERT-base's quality with about 40% fewer parameters,
which matters on a small CPU-served backend. See [§11.13](#1113-distilbert).

### How it was trained

* `distilbert-base-uncased` plus a 16-way classification head, fine-tuned end to end.
* **Class-weighted cross-entropy** with "balanced" inverse-frequency weights ([§11.6](#116-class-weights)).
* Fixed hyperparameters: lr 5e-5, 10 epochs, batch 16, max_len 256, 10% linear warm-up, weight decay 0.01,
  gradient clipping at 1.0, seed 42 ([§11.12](#1112-hyperparameters)).
* **Grouped 5-fold CV** on the 384 train rows (`python a5_train.py cv`), then **one** final fit on all train rows,
  evaluated **once** on the 73 test rows (`python a5_train.py final`).

### Why compare against TF-IDF + logistic regression?

A fine-tuned transformer is only worth its cost if it beats a strong cheap model. `a5_baseline.py` uses word 1–2-gram
plus char 2–5-gram TF-IDF with `LogisticRegression(C=10, class_weight="balanced")` on the same folds. See [§11.10](#1110-tf-idf--logistic-regression-with-balanced-class-weights).

### Results

| Model | CV acc | CV macro-F1 (± std) | Test acc | Test macro-F1 | Test κ |
|---|---|---|---|---|---|
| TF-IDF + LR (balanced) | 0.809 | 0.775 | 0.822 | 0.758 | 0.804 |
| Gemini zero-shot (A10) | — | — | 0.808 | 0.754 | — |
| **DistilBERT (A5)** | **0.824** | **0.792 (± 0.055)** | **0.863** | **0.814** | **0.849** |

**Honest reading:** DistilBERT wins, but its edge over the baseline (about 0.02 macro-F1 in CV) is *inside* the ±0.055
fold-to-fold spread, and a second seed scored 0.802 test macro-F1. So the gain is real but small. The weakest classes
are the rarest: `penalty_and_damages` (1 test example, F1 0.0, predicted as security_deposit) and `renewal_option`
(2 examples, F1 0.67).

---

## 6. Phase 3b: A6 risk classifier

**Task:** `normalized_clause` → `safe` / `caution` / `risky`, using the Master Doc §12 norm-comparison rubric.
**When:** 2026-11-15 (DistilBERT), 2026-11-22 (Gemini promoted to primary).
**Code:** [a6_risk_classifier/](a6_risk_classifier/).

### Step 1: the planned approach (DistilBERT, same recipe as A5)

`a6_train.py` is A5's script pointed at `final_risk_level`. The difficulty is **imbalance**: only **24 risky
training rows** (6%) against 292 safe. Balanced class weights were used without extra manual up-weighting.
Per-epoch validation macro-F1 was tracked *inside CV only* (`epoch_val_macro_f1`, peak at epoch 6), but the fixed 10
epochs were kept so the test set never influenced the choice.

### Step 2: honest failure analysis

| Model (73-row test set) | Acc | Macro-F1 | κ | Risky caught |
|---|---|---|---|---|
| DistilBERT alone | 0.712 | 0.431 | 0.295 | **0 / 4** |
| TF-IDF + LR alone | 0.781 | 0.581 | 0.366 | 1 / 4 |
| OR-ensemble ("risky if either says risky, else DistilBERT") | 0.726 | 0.545 | 0.344 | 1 / 4 |

(CV for DistilBERT: acc 0.761, macro-F1 0.499, 14 risky→safe misses across folds.) A 66M-parameter model cannot learn a
reliable "risky" concept from 24 examples. That is classic small-data overfitting ([§11.15](#1115-overfitting)).
`a6_ensemble.py` tested whether an **OR-ensemble** (flag risky if *either* model says so) would recover recall. It helped
only slightly.

### Step 3: rubric-anchored Gemini as the primary classifier

`a6_gemini_eval.py` sent each clause to Gemini with **the same rubric and few-shot examples A2 used** (the risk-only
"vote" prompt), at temperature 0.0.

| Gemini zero/few-shot | Acc | Macro-F1 | κ | Risky caught |
|---|---|---|---|---|
| Test split (n = 73) | 0.863 | 0.795 | 0.662 | **4 / 4** |
| Full dataset (n = 457) | 0.897 | 0.828 | 0.724 | 25 / 28 |

That gap was decisive, so production (`backend/app/services/risk_classifier.py`) uses **Gemini as the decision-maker**
and keeps the **local DistilBERT + TF-IDF OR-ensemble as a per-clause fallback** (no API key, timeout, or bad JSON).
**Read [§11.11 Circularity risk](#1111-circularity-risk) before quoting the Gemini numbers.** Gemini also produced
the dataset's labels, so these numbers flatter it to an unknown degree.

**Team decision (2026-11-16):** A6's local model is accepted as weaker than A5 and is not under active improvement.

---

## 7. Phase 3c: A7 simplification model

**Task:** `normalized_clause` → `final_level_teen` / `final_level_adult` / `final_level_senior`.
**When:** 2026-11-16. **Where trained:** Google Colab GPU ([A7_Colab_Training.ipynb](a7_simplification/A7_Colab_Training.ipynb)).
Local CPU was measured and found infeasible: 22.6 min per epoch and 4.7 min per validation generation pass, which is about 22.7 h for full CV.
**Code:** [a7_simplification/a7_train.py](a7_simplification/a7_train.py).

### Design decisions

* **Flan-T5-base** ([§11.14](#1114-flan-t5)): an encoder-decoder (text-in, text-out) model already instruction-tuned,
  so "simplify for a teenager: …" is a natural input for it.
* **LoRA/PEFT instead of full fine-tuning** (Master Doc §14.6, [§11.16](#1116-lora--peft)): base weights frozen, only
  rank-16 adapters on the attention **q** and **v** projections are trained (about 1.77M parameters, about 0.7% of 248M). That means
  less overfitting on 1,152 pairs, less GPU memory, and no catastrophic forgetting.
* **One model, three behaviours, selected by an instruction prefix.** Each dataset row becomes 3 training pairs:
  `"simplify for a teenager: <clause>"`, `"simplify for an adult: …"`, `"simplify for a senior citizen: …"`.
  This is one adapter, not three. The prefix strings must stay byte-identical in `backend/app/services/simplifier.py`.
* Hyperparameters: lr 1e-4, 10 epochs, batch 8, input 256 / output 128 tokens, warm-up 10%, weight decay 0.01, LoRA
  r=16, α=32, dropout 0.05, seed 42.
* Targets are the human-corrected `final_level_*` columns. Padding tokens are masked with -100 so they don't count in the loss.

### Evaluation (four metrics, because readability alone is not enough)

| Metric | Why it is there |
|---|---|
| **ROUGE-L** vs the reference ([§11.19](#1119-rouge-l)) | Content overlap: did it say the same thing as the reviewed reference? |
| **Flesch-Kincaid grade** ([§11.17](#1117-flesch-kincaid-readability)) | Did the reading level actually drop, and differ by persona? |
| **SMOG index** ([§11.18](#1118-smog-index)) | A second readability formula, as a cross-check |
| **Digit-preservation rate** ([§11.20](#1120-digit-preservation-rate)) | A readable simplification that silently changes ₹27,000 to ₹27,700 is *worse* than none |

| Test (73 clauses × 3) | FK grade (reference) | SMOG | ROUGE-L | Digit preservation |
|---|---|---|---|---|
| Original clause (full dataset) | 13.4 | — | — | — |
| Teen | 5.74 (5.48) | 8.27 | 0.404 | 0.877 |
| Adult | 10.81 (10.83) | 12.01 | 0.505 | 0.932 |
| Senior | 8.14 (7.45) | 10.06 | 0.396 | 0.890 |
| **Overall** | | | **0.435** (CV 0.431) | |

What this shows: the generated grade levels closely track the human-reviewed references, so the single shared model
learned **three distinct styles**, not one averaged style. The CV and test ROUGE-L agree (no overfitting gap). The CV curve
was still rising at epoch 10, so more epochs might help. Adult digit preservation (0.932) equals the gold labels' own ceiling.

> Note: `a7_outputs/test_results.json` still contains the *pre-fix* digit-preservation values (≈0.45–0.52). A
> thousands-separator bug ("24,000" vs "24000") was later fixed and the saved predictions were re-scored with
> `a7_rescore.py`, which produced the 0.877 / 0.932 / 0.890 above. `a10_outputs/simplify_results.json` carries the corrected values.

**Post-generation safety net:** because abstractive generation on about 450 clauses doesn't reliably preserve facts,
the backend runs a deterministic `consistency_guard.py` after A7. It repairs a single corrupted number, strips invented
dates, and fixes landlord/tenant role swaps. See [backend/README.md](../backend/README.md#a7-simplifier--consistency-guard).

---

## 8. Phase 3d: A7b risk-explanation generator

**Not in the original spec.** Added because A6 predicts only a label, while the app's Clause Detail screen needs a
"why" (`risk_reason`) and an "if you don't comply" (`consequence`).
**When:** 2026-11-17. **Code:** [a7b_risk_explainer/a7b_train.py](a7b_risk_explainer/a7b_train.py), trained on Colab.

* A **second, separate LoRA adapter** on the same frozen Flan-T5-base. It is kept separate so that mixing tasks into A7's small adapter
  can't degrade both, and so it can be switched off independently (`NYAYA_RISK_EXPLAINER`).
* Input prefix: `explain why this {clause_type} clause is classified as {risk_level}: <clause>` and the matching
  "consequence" prefix. That gives 768 training pairs (384 × 2).
* **It is post-hoc rationalisation:** at inference it is conditioned on A5's and A6's *predicted* labels, so it explains whatever
  label they produced, including a wrong one. It is not independent reasoning ([§11.21](#1121-post-hoc-rationalisation)).
* **Production restriction:** with only 24–28 risky training rows, inspection of the test predictions showed it
  collapsing risky explanations into near-identical text (sometimes calling a risky clause "a standard rule"). The pipeline
  therefore uses A7b **only for safe and caution clauses**. Risky clauses get Gemini's own explanation, produced in the
  same call that flagged them.
* Metrics were planned per task and per risk level (ROUGE-L, digit preservation). The trained outputs and metrics are not
  committed to this repo, so no figures are quoted here.

---

## 9. Phase 5: A10 zero-shot baseline and evaluation

**Why:** Master Doc §18–§19. The honest question is *"was fine-tuning worth it compared with just calling an LLM?"* Report the
result even if it doesn't flatter the fine-tuned models.
**When:** around 2026-11-20. **Model:** Gemini (chosen for consistency with A2/A6, instead of the Claude/GPT the guide names).

* `a10_classify_eval.py`: **zero-shot** (not few-shot) clause typing. The prompt contains only the 16 labels and a one-line
  description of each, with no examples. It is compared with A5 on the same 73 test rows. None of A2's 9 few-shot rows are in the test split.
* `a10_simplify_eval.py`: zero-shot simplification with only the audience name and "don't invent facts, keep every
  number" (A2's style guide is deliberately not reused). Metrics are computed by **importing A7's own functions**
  (`eval_level`, `digit_preservation_rate`, `_rouge`) so the two sets of numbers are directly comparable.

| | Fine-tuned | Gemini zero-shot | Verdict |
|---|---|---|---|
| Clause type (test macro-F1) | **0.814** (A5) | 0.754 | Fine-tuning wins |
| Risk level (test macro-F1) | 0.431 (A6 DistilBERT) | **0.795** (few-shot + rubric) | LLM wins clearly, so it became primary |
| Simplification ROUGE-L | 0.435 (A7) | **0.442** | About equal |
| Teen / adult / senior FK grade | **5.74 / 10.81 / 8.14** | 8.47 / 9.45 / 9.13 | Only A7 separates the personas |
| Digit preservation | 0.88–0.93 | **0.99–1.00** | LLM is better at keeping facts |

A mixed result, reported as such. Master Doc §14.7 predicted exactly this kind of outcome as realistic and creditable.

---

## 10. Results at a glance

| Module | Model | Headline test metric | Status |
|---|---|---|---|
| A5 | DistilBERT fine-tuned | acc 0.863, macro-F1 0.814, κ 0.849 | ✅ in production |
| A6 | Gemini few-shot + rubric (primary) / DistilBERT + TF-IDF OR-ensemble (fallback) | macro-F1 0.795, 4/4 risky (Gemini); 0.545 (ensemble) | ✅ in production |
| A7 | Flan-T5-base + LoRA (r=16) | ROUGE-L 0.435; FK 5.7 / 10.8 / 8.1 | ✅ in production + consistency guard |
| A7b | Flan-T5-base + second LoRA | qualitative only; disabled for risky clauses | ✅ in production (safe/caution) |
| A10 | Gemini zero-shot | see §9 | ✅ evaluated |

---

## 11. Concepts explained

Each entry answers **what it is · where this project uses it · why · when you should (and shouldn't) use it.**

### 11.1 Fine-tuning vs training from scratch vs zero/few-shot
* **What:** *Training from scratch* learns language from nothing (billions of tokens). *Fine-tuning* takes a pre-trained
  model and trains it a little more on your task. *Zero-shot* asks a large model with only an instruction. *Few-shot*
  adds a handful of worked examples to the prompt.
* **Where:** A5, A6, A7 and A7b are fine-tuned. A10 is zero-shot. A2's labelling and A6's production path are few-shot.
* **Why:** 457 clauses are enough to *adapt* a model but nowhere near enough to train one (Master Doc §14.4).
* **When:** fine-tune when you need a consistent output format, a measurable model, or offline/cheap inference. Use few-shot when data
  is tiny (like 24 risky rows) and a strong general model exists.

### 11.2 Grouped split and data leakage
* **What:** *Leakage* means information from the test set sneaks into training, so scores look better than real-world
  performance. A *grouped split* keeps all rows of one group (here, one agreement) on the same side.
* **Where:** the `split` column (15 vs 4 agreements) and `cv_fold` (5 agreement-groups) in the v2 CSV, used by every model.
  The TF-IDF vectoriser is also refit inside each fold so held-out vocabulary never leaks in.
* **Why:** clauses from the same agreement share template wording. A random split would put sister clauses on both
  sides, and the model would be rewarded for memorising templates.
* **When:** use grouped splitting whenever rows are not independent: same patient, same user, same document, same template.

### 11.3 Cross-validation (grouped 5-fold)
* **What:** split the training data into *k* parts. Train on *k−1*, validate on the remaining one, rotate *k* times, and
  report the mean and standard deviation.
* **Where:** `python a5_train.py cv`, `a6_train.py cv`, `a7_train.py cv`, `a7b_train.py cv`, and both baselines, all
  on the same `cv_fold` 0–4.
* **Why:** a single 73-row test set is noisy. CV uses all 384 training rows for validation, gives an error bar
  (A5: 0.792 ± 0.055), and lets you watch epoch curves *without touching test*.
* **When:** small datasets (always worth it here). Skip it only when one training run is so expensive that k runs are unaffordable.
  Even then, A7's CV was run on Colab rather than skipped.

### 11.4 Precision, recall and the confusion matrix
* **What:** for a class *c*: precision = TP/(TP+FP), "when I say *c*, am I right?". Recall = TP/(TP+FN), "of
  all real *c*, how many did I find?". The confusion matrix tabulates true label against predicted label.
* **Where:** `classification_report` and `confusion_matrix` in every classifier's `test_results.json`, plus A2's
  model-vs-reviewer matrix.
* **Why:** for a tenant-protection tool the costly error is **missing a risky clause** (low risky recall), so A6 also
  reports a dedicated **risky→safe miss count**.
* **When:** always look past accuracy when classes are imbalanced or errors have unequal costs.

### 11.5 F1, per-class F1 and Macro-F1
* **What:** F1 = 2·P·R/(P+R), the harmonic mean, which stays low if either P or R is low. *Per-class F1* is computed for each label.
  **Macro-F1** = the plain average of per-class F1s, so every class counts equally. *Weighted F1* averages by support,
  so big classes dominate.
* **Where:** the headline metric of A5, A6 and A10 classification (`f1_score(average="macro")`), plus `per_class` in the results JSON.
* **Why, with a real example:** A6 DistilBERT scored **71% accuracy** yet **macro-F1 0.431**. Per-class F1 was safe 0.82,
  caution 0.47, **risky 0.00**. Accuracy hid that it never finds a risky clause, because safe clauses are 73% of the
  test set. Macro-F1 exposes it.
* **When:** use macro-F1 when the rare classes matter as much as the common ones (they do here). Use accuracy only for balanced
  classes. Use weighted-F1 when you care about overall volume.

### 11.6 Class weights
* **What:** multiply each class's loss by a weight so mistakes on rare classes cost more. The "balanced" formula is
  `w_c = N / (C · N_c)` (N rows, C classes, N_c rows in class c).
* **Where:** `torch.nn.CrossEntropyLoss(weight=w)` in `a5_train.py` and `a6_train.py`, and `class_weight="balanced"` in both
  baselines. For A6's training split (292/68/24): **safe 0.44, caution 1.88, risky 5.33**.
* **Why:** without weights the cheapest way to lower the loss is to predict "safe" for everything. Weighting was chosen
  over **down-sampling** because down-sampling would throw away scarce real data.
* **When:** moderate imbalance with enough minority examples to learn from. Weights cannot create information that
  isn't there. With 24 risky rows they were not enough, which is why A6 moved to an LLM (see §6).

### 11.7 Cohen's kappa (κ)
* **What:** agreement between two raters, corrected for agreement expected by chance:
  `κ = (p_o − p_e) / (1 − p_e)`, where `p_o` = observed agreement and `p_e` = Σ_c (rowshare_c × colshare_c).
  1 = perfect, 0 = no better than chance, below 0 = worse than chance. Rough scale (Landis & Koch): 0.41–0.60 moderate, **0.61–0.80
  substantial**, above 0.80 almost perfect. **Weighted κ** gives partial credit for near misses on *ordered* labels. The quadratic
  weights here mean safe↔risky is penalised four times more than safe↔caution.
* **Where:**
  1. **A2 QA**: Gemini's label vs the human reviewer's final label on 211 reviewed rows gave **κ = 0.65, weighted κ = 0.76**
     (`archive/merge_and_report.py`'s `kappa()`). "κ ≥ 0.60" was one of the four gates before training could start.
  2. **Model evaluation**: `cohen_kappa_score(y_true, y_pred)` in `a5_train.py`, `a6_train.py` and both baselines
     (A5 test κ 0.849, A6 DistilBERT κ 0.295).
* **Worked example (A2's real matrix):** 178 of 211 agree, so p_o = 0.844. The row and column totals give
  p_e = (154·143 + 41·52 + 16·16)/211² = 0.548. Then κ = (0.844 − 0.548)/(1 − 0.548) = **0.65**. Note that 84% raw agreement shrinks
  to 0.65 because, with 68% safe labels, two raters would agree a lot by chance alone.
* **Why:** raw percent-agreement is inflated by a dominant class. Kappa is the standard way to report label quality.
* **When to use:** two raters (or model vs truth) assigning **categorical** labels, especially with imbalance. Use
  weighted κ for **ordinal** labels. Use **Fleiss' κ** for 3+ raters, and correlation or ICC for continuous scores. Don't use it when one
  class is so dominant that p_e ≈ 1 (κ becomes unstable).

### 11.8 Temperature
* **What:** a sampling knob for LLMs. Token probabilities are `softmax(z / T)`. **T = 0** means always pick the most likely token (deterministic).
  Higher T flattens the distribution, giving more varied, more "creative" output.
* **Where:**
  | Use | T | File |
  |---|---|---|
  | A2 main label | **0.0** | `A2_labeling/config.py` `MAIN_TEMPERATURE` |
  | A2 self-consistency vote | **0.7** | `VOTE_TEMPERATURE` |
  | A6 production Gemini classification | **0.0** | `backend/app/services/risk_classifier.py` |
  | Ask AI chat answers | **0.2** | `backend/app/config.py` `chat_temperature` |
* **Why:** labels must be reproducible (T=0). A vote at T=0 would just repeat the first answer, so votes need T>0 to
  *probe* whether the answer is stable. Chat gets a little variety for natural phrasing while staying grounded.
* **When:** T≈0 for classification, extraction and anything you'll evaluate. Moderate T (0.5–0.9) for sampling multiple
  candidates (self-consistency, brainstorming). Never use high T for facts.

### 11.9 Self-consistency (voting)
* **What:** ask the same question several times with T>0 and take the majority answer. The *disagreement itself* is a
  cheap uncertainty signal.
* **Where:** A2: 1 main pass (T=0) + 1 extra risk vote (T=0.7). Results: 424 rows "2 of 2", 24 rows "1 of 2" (the 9 gold
  rows had no votes). Every split row was sent to human review.
* **Why:** a single LLM response can be unreliable on ambiguous clauses (Master Doc §10.5). With only 2 votes there is no
  majority to take, so here voting works as a **disagreement detector**, not a tie-breaker. The QA report confirms it
  works: split rows were correct only **54%** of the time vs **88%** for unanimous ones.
* **When:** ambiguous items where a quality boost is worth N× API cost. Use ≥3 votes if you want a real majority. Remember
  that unanimous-but-wrong answers still exist (the lock-in clause), which is why audits and random sampling were kept alongside it.

### 11.10 TF-IDF + logistic regression with balanced class weights
* **What:** **TF-IDF** turns text into a sparse vector. Each term's weight is its frequency in the clause (TF; `sublinear_tf`
  = 1+log tf) times its rarity across clauses (IDF), so distinctive words like *sublet* or *arbitration* score high and *the* scores
  low. **Logistic regression** learns one weight per feature per class, and softmax turns the scores into probabilities.
* **Where:** `a5_baseline.py` and `a6_baseline.py`, plus production as half of A6's fallback ensemble (`baseline_model.joblib`).
  Features: word 1–2-grams (`min_df=1`) **plus** character 2–5-grams within word boundaries (`char_wb`, `min_df=2`), stacked.
  `C=10` (weak regularisation, because the feature space is informative), `class_weight="balanced"`, `max_iter=3000`.
* **Why this baseline:**
  1. It is the standard strong, cheap baseline for small text-classification sets. If a transformer can't beat it, the transformer isn't worth it.
  2. Char n-grams are robust to **OCR typos** ("shal!", "Licencse") and word variants ("terminate/termination").
  3. Balanced weights handle the same imbalance problem as §11.6.
  4. It trains in seconds, is deterministic, and is interpretable.
  5. In A6 it actually *beat* DistilBERT (0.581 vs 0.431 macro-F1), which justified keeping it in the ensemble.
* **When:** always build it first on small or medium text tasks. It is weak when meaning depends on long-range context
  or paraphrase (where transformers win, as in A5).

### 11.11 Circularity risk
* **What:** an evaluation is *circular* when the thing being judged also shaped the answer key, so the score partly measures
  "agreement with itself" instead of correctness.
* **Where it exists in this project:**
  1. **A6 Gemini eval:** the ground-truth risk labels were drafted by **Gemini** (A2) with **the same rubric and few-shot
     examples** the evaluated Gemini prompt uses. Agreement with those labels is partly self-agreement.
  2. **A10:** the zero-shot model is Gemini again, so it is not an independent model family (both A10 docstrings say so).
  3. **A7 / A10 simplification:** ROUGE-L references are Gemini-drafted text that humans then corrected, so a higher ROUGE-L partly
     means "closer to Gemini's style".
  4. **Human review anchoring:** reviewers saw Gemini's suggestion before judging, so even `human_verified` rows carry some
     anchoring bias.
  5. **A7b:** explanations are conditioned on A5/A6's own predictions (post-hoc, §11.21).
* **How it was mitigated:** the golden rule (clause text is always real, never generated); the rubric was derived from
  **train rows only**; **every test row was human-reviewed**; a blind random sample measured label quality; the few-shot rows are
  all in train and none were evaluated as test; A10 uses *zero*-shot prompts so it does not reuse A2's examples.
* **How big might it be?** A check computed for this README from `gemini_eval_full.csv`: Gemini scores acc 0.897 / macro-F1
  0.828 on all 457 rows, but **0.855 / 0.813 (κ 0.69)** on the 220 rows a human verified or corrected, and 0.863 / 0.795 on the
  73-row test set. It is a little lower where humans intervened, consistent with mild inflation from the 237 unreviewed rows.
* **When to worry:** whenever an LLM labels data that the same LLM (or a model trained on those labels) is then scored on.
  The fix is an independently labelled test set, or a different model family as judge.

### 11.12 Hyperparameters
* **What:** settings chosen *before* training (not learned from data): learning rate, epochs, batch size, max sequence
  length, warm-up, weight decay, gradient clipping, seed; for LoRA also rank r, α and dropout; for TF-IDF/LR the n-gram ranges, `min_df` and C.
* **Values used:**

  | | A5 / A6 DistilBERT | A7 / A7b Flan-T5 + LoRA | TF-IDF + LR |
  |---|---|---|---|
  | Learning rate | 5e-5 (AdamW) | 1e-4 (AdamW, adapter params only) | — |
  | Epochs | 10 | 10 | — |
  | Batch size | 16 | 8 | — |
  | Max length | 256 tokens | 256 in / 128 out | — |
  | Warm-up / schedule | 10% linear warm-up, then linear decay | same | — |
  | Weight decay | 0.01 | 0.01 | — |
  | Grad clipping | 1.0 | — | — |
  | LoRA | — | r 16, α 32, dropout 0.05, targets q,v | — |
  | Other | seed 42, class-weighted CE | seed 42, pad = −100 | word 1–2g + char 2–5g, C=10, balanced |
* **Why fixed up front:** with 73 test rows, picking hyperparameters by test score would overfit the test set. Choices were
  standard literature defaults for these model sizes, and CV epoch curves (A6 peaked at epoch 6, A7 still rising at 10) were
  recorded as evidence but **not** used to retune.
* **When to tune:** with a proper validation set or nested CV, never on test. Learning rate matters most, then epochs.

### 11.13 DistilBERT
* **What:** a 6-layer, 768-dimensional transformer **encoder** (about 66M parameters), produced by *knowledge distillation* from
  BERT-base (110M). A small "student" is trained to mimic the large "teacher". It keeps about 97% of BERT's quality, is about 60% faster
  and about 40% smaller. Text is tokenised with WordPiece (30,522-token vocabulary). For classification, the final `[CLS]` vector
  goes through dropout and a linear layer to produce per-class logits.
* **Where:** A5 (16 classes) and A6 (3 classes, now the fallback). `distilbert-base-uncased` (lower-cased input).
* **Why:** it understands context (self-attention links a condition 30 words away to its obligation) while staying light
  enough to serve on CPU. Note that DistilBERT has **no segment embeddings**, so the backend passes `return_token_type_ids=False`.
* **When:** sentence or short-document classification with modest data and compute. Use bigger encoders when you have more
  data and GPUs. Use TF-IDF when a linear model already matches it.

### 11.14 Flan-T5
* **What:** Google's T5 (Text-to-Text Transfer Transformer, an **encoder-decoder**) further **instruction-tuned** on 1,800+ tasks
  ("Flan"). Every task is "text in, text out", so it already follows prefixes like "summarize: …". `flan-t5-base` is about
  248M parameters with a SentencePiece tokeniser (32,100 tokens).
* **Where:** A7 (simplification) and A7b (explanations), each with its own LoRA adapter on the same frozen base.
* **Why:** simplification is *generation*, which an encoder-only model like DistilBERT cannot do. Instruction tuning means the
  "simplify for a teenager:" prefix is learned fast from few examples, and "base" fits a free Colab T4 and CPU inference.
* **When:** conditional generation (rewrite, summarise, explain) with limited data. Use larger decoder-only LLMs when
  quality matters more than cost or offline use.

### 11.15 Overfitting
* **What:** the model memorises its training examples instead of learning the general pattern. Training loss keeps falling while
  validation performance stalls or drops.
* **Where:** A6 DistilBERT on 24 risky rows (0/4 risky test recall). A7 was checked for it: CV ROUGE-L 0.431 vs test 0.435,
  so no gap.
* **Why it matters:** small datasets plus large models is exactly the overfitting regime. LoRA, weight decay, fixed epochs
  and grouped CV are all countermeasures.

### 11.16 LoRA / PEFT
* **What:** *Parameter-Efficient Fine-Tuning*. **LoRA** freezes each weight matrix W₀ and learns a low-rank update
  `ΔW = (α/r)·B·A`, with B ∈ ℝ^{d×r} and A ∈ ℝ^{r×k}, r ≪ d. Only A and B train.
* **Where:** A7 and A7b, using `peft.LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules=["q","v"])`. For flan-t5-base
  that is 72 q/v projections × 16·(768+768) ≈ **1.77M trainable params (≈0.7%)**. The saved adapter is a few MB, while
  the base model loads from the Hugging Face cache.
* **Why:** less overfitting on small data, less GPU memory, and the base model's general language skill is preserved
  (Master Doc §14.6). Two adapters (A7, A7b) can share one base.
* **When:** adapting models ≥100M parameters with limited data or GPU. Full fine-tuning is fine for small models (DistilBERT
  here) or large datasets.

### 11.17 Flesch-Kincaid readability
* **What:** the Flesch-Kincaid **Grade Level** estimates the US school grade needed to read a text:
  `FKGL = 0.39 × (words / sentences) + 11.8 × (syllables / words) − 15.59`. Long sentences and long words make the grade go up.
* **Where:** `export_results.py` (grade of each labelled text), `archive/merge_and_report.py` (QA §7),
  `a7_simplification/a7_readability_check.py` (sanity check of the gold data before training), and `a7_train.py`'s
  `eval_level()` (via `textstat.flesch_kincaid_grade`), reused by A10.
* **Why:** Master Doc §18 requires that readability *drops* from original → simplified, and drops most for teen. It did: 13.4
  → teen 5.7 / senior 8.1 / adult 10.8. It also proves the personas differ.
* **When / limits:** quick, explainable, language-specific (English only, so it is meaningless for Gujarati). It is unreliable on very short
  texts (one sentence can score extreme values) and blind to meaning: a scrambled simple sentence scores well. Always pair it
  with a content metric (ROUGE-L) and a fidelity check (digit preservation).

### 11.18 SMOG index
* **What:** "Simple Measure of Gobbledygook": the years of schooling needed, based on the count of words with 3+ syllables
  (`1.043·√(polysyllables × 30/sentences) + 3.1291`).
* **Where:** `a7_train.py` / A10 (`textstat.smog_index`). **Why:** a second, differently built readability formula. If FK and
  SMOG agree, the readability claim is more robust.

### 11.19 ROUGE-L
* **What:** the F-measure of the **Longest Common Subsequence** between generated and reference text (in-order words, not
  necessarily adjacent). Stemming is on.
* **Where:** A7 and A7b evaluation, A7 CV epoch curves, A10 simplification comparison (`rouge_score`).
* **Why:** a standard automatic content-overlap measure for summarisation and simplification. **Limits:** it rewards wording close to
  the reference (see circularity, §11.11) and can't tell a paraphrase from a wrong statement.

### 11.20 Digit-preservation rate
* **What (project-specific):** the share of distinct numbers with ≥3 digits in the original clause that also appear in the generated
  text, after removing thousands separators. 1–2-digit counts are excluded because the style guide spells "2 months" as
  "two months" by design.
* **Where:** `a7_train.py` `digit_preservation_rate()`, `a7_rescore.py`, A10.
* **Why:** for a lease, a wrong rent or deposit figure is the worst possible simplification error, and readability and ROUGE
  can't detect it.

### 11.21 Post-hoc rationalisation
* **What:** generating an explanation *for a decision already made*, rather than reasoning to the decision.
* **Where:** A7b is conditioned on A5/A6's predicted labels. **Why it matters:** if A6 is wrong, A7b will fluently justify the
  wrong label, so the app tags these texts with an "AI generated" pill. **Contrast:** A2's chain-of-thought puts reasoning
  *before* the label, which is the opposite design.

### 11.22 Rubric-anchored, chain-of-thought and structured-output prompting
* **Rubric-anchored:** the explicit threshold table (norms + per-category rules) goes in the prompt, so "risky" means *the
  team's* definition, not the model's implicit one (Master Doc §10.1, "the single highest-leverage fix").
* **Chain-of-thought:** the model writes its reasoning first. This improves calibration, and is used internally only, never shown to users.
* **Structured output:** `response_mime_type="application/json"` + Pydantic validation + re-prompt on failure, which is "cheap
  insurance against silently corrupt rows".

### 11.23 OR-ensemble
* **What:** combine models by "positive if *any* member says positive". It raises recall at the cost of precision.
* **Where:** A6 fallback: risky if DistilBERT *or* TF-IDF says risky, otherwise DistilBERT's label. **Why:** the two models miss
  *different* risky clauses, and missing a risky clause costs more than a false alarm.

### 11.24 Wilson score interval
* **What:** a confidence interval for a proportion that behaves well with small n (unlike the naive p ± 1.96·√(p(1−p)/n)).
* **Where:** A2 QA report: "94% (84–98%)" from a 51-row sample. **Why:** with few reviewed rows, the range is the honest number to quote.

### 11.25 Seeds, smoke mode and reproducibility
* Every script fixes `random`, `numpy` and `torch` seeds (42). A5 was re-run with seed 1 (0.802 test macro-F1) to measure
  run-to-run noise. `--smoke` swaps in a tiny random model for an offline pipeline check whose numbers are meaningless, so the
  code path is tested without downloading weights.

---

## 12. How to reproduce

```bash
# A2 (needs ml/.env with GEMINI_API_KEY; resumable, cached)
cd ml/A2_labeling && pip install -r requirements.txt
python run_labeling.py --dry-run          # print one full prompt, no API call
python run_labeling.py --pilot            # 25 pilot rows + votes
python run_labeling.py --full             # everything else
python export_results.py                  # cache -> exports/labeled_<prompt>.csv
#   (review + merge already done - DO NOT re-run archive/merge_and_report.py on v2)

DATA=../A2_labeling/exports/rental_dataset_labeled_v2.csv

# A5
cd ../a5_clause_classifier && pip install -r requirements.txt
python a5_baseline.py $DATA
python a5_train.py cv    --csv $DATA
python a5_train.py final --csv $DATA        # saves a5_outputs/model -> copy to backend/models/clause_classifier

# A6
cd ../a6_risk_classifier
python a6_baseline.py $DATA a6_outputs      # also writes baseline_model.joblib for the fallback ensemble
python a6_train.py final --csv $DATA
python a6_ensemble.py $DATA a6_outputs/test_predictions.csv
python a6_gemini_eval.py --test-only        # needs GEMINI_API_KEY

# A7 / A7b: use the Colab notebooks (GPU); a7_train.py / a7b_train.py are the same code
# A10
cd ../a10_zero_shot_eval && python a10_classify_eval.py && python a10_simplify_eval.py
```

Then copy trained folders into `backend/models/*` as described in [backend/README.md](../backend/README.md#model-weights-why-a-fresh-clone-defaults-to-stub).

---

## 13. Known limitations and honest caveats

* **Small and regional:** 457 clauses from 19 Gujarat agreements. The norms are valid for Gujarat residential leases only.
* **Thin classes:** 5 clause types have fewer than 15 training rows, and the risky class has 24 training rows. Expect high variance there.
* **Gujarati:** only 35 rows. Models train on the English `normalized_clause`, and production assumes English text.
* **237 training labels** were not read line by line by a team member (estimated about 94% correct).
* **Circularity** in every Gemini-vs-labels comparison (§11.11).
* **A7b** has no committed metrics and is excluded for risky clauses.
* **Weights aren't published** (no HF Hub / LFS), so reproducing `real` mode on a new machine means retraining.
