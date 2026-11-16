# A2 labelling QA report - prompt `p3-lite`, rubric `v2.1`

## 1. Coverage

| label_source | train | test |
|---|---|---|
| human_gold | 9 | 0 |
| human_corrected | 22 | 11 |
| human_verified | 116 | 62 |
| llm_silver | 237 | 0 |

Total rows: 457. Test rows reviewed: 73 of 73.

## 2. How accurate is the model's risk label?

Accuracy = share of rows where your final label equals the model's own label. The range is a 95% Wilson interval: with few rows it is wide, so read the range, not the single number.

| group | rows | model right | accuracy | 95% range |
|---|---|---|---|---|
| TEST split (all reviewed) | 73 | 62 | 85% | 75% - 91% |
| Train, random sample of unflagged rows | 51 | 48 | 94% | 84% - 98% |
| Train, flagged rows | 87 | 68 | 78% | 68% - 86% |
| All reviewed rows | 211 | 178 | 84% | 79% - 89% |

**Estimate for the 237 train rows nobody read (`llm_silver`): about 94% correct (plausible range 84% - 98%).** This is the number to quote in the report, because the sample was drawn blindly from rows no flag caught.

### Confusion matrix (rows = model, columns = your final label, all reviewed rows)

| model \ final | safe | caution | risky |
|---|---|---|---|
| **safe** | 133 | 20 | 1 |
| **caution** | 9 | 31 | 1 |
| **risky** | 1 | 1 | 14 |

Cohen's kappa (model vs you): **0.65**; quadratic-weighted kappa (counts safe-vs-risky as worse than safe-vs-caution): **0.76**. Rough guide: 0.61-0.80 substantial, above 0.80 almost perfect.

Dangerous errors (model said **safe**, truth **risky**): **1**: GJ-GANDHINAGAR-2024-024_c6B. False alarms (model said risky, truth safe): 1.

### Which review reasons actually found errors?

| reason | rows reviewed | model wrong | error rate |
|---|---|---|---|
| audit_keyword | 12 | 6 | 50% |
| vote_disagreement | 24 | 11 | 46% |
| ambiguous | 12 | 5 | 42% |
| category_mismatch | 18 | 3 | 17% |
| test_split | 73 | 11 | 15% |
| translation_check | 34 | 5 | 15% |
| random_sample | 51 | 3 | 6% |
| audit_term | 19 | 1 | 5% |
| audit_number | 3 | 0 | 0% |

A reason with a high error rate is worth keeping; one with ~0% errors over many rows can be dropped next time.

## 3. Do the extra votes predict mistakes?

| votes | rows reviewed | model right | accuracy |
|---|---|---|---|
| unanimous | 187 | 165 | 88% |
| split | 24 | 13 | 54% |

If unanimous rows are almost as often wrong as split rows, votes are not adding information. Remember that unanimous-but-wrong rows (like the lock-in clause) are only caught by the audits and the random sample.

## 4. Clause type

Model's clause type equals your `mapped_clause_type` on 430 of 448 labelled rows (96%). `final_clause_type` = your mapped type unless you filled `correct_clause_type` (12 rows changed).

Disagreements: GJ-JAM-2025-001_c9 (you: other, model: lease_term), GJ-JAM-2025-001_c15b (you: utilities, model: taxes_and_charges), GJ-JAM-2025-001_c30 (you: termination, model: alterations_and_fixtures), GJ-VADODARA-2023-006_c15 (you: alterations_and_fixtures, model: maintenance), GJ-NADIAD-2022-009_c7 (you: permitted_use_and_occupancy, model: subletting_and_assignment), GJ-SURAT-2020-011_cSchedule (you: other, model: lease_term), GJ-VADODARA-2023-018_c20 (you: maintenance, model: taxes_and_charges), GJ-VADODARA-2019-019_c14 (you: termination, model: other), GJ-RAJKOT-2025-021_c17 (you: termination, model: alterations_and_fixtures), GJ-BHARUCH-2025-022_c8 (you: maintenance, model: other), GJ-VADODARA-2025-023_c7A (you: termination, model: lease_term), GJ-GANDHINAGAR-2024-024_c2 (you: renewal_option, model: lease_term), GJ-GANDHINAGAR-2024-024_c3 (you: termination, model: penalty_and_damages), GJ-GANDHINAGAR-2024-024_c12B (you: maintenance, model: alterations_and_fixtures), GJ-AHMEDABAD-2025-025_c8a-i (you: termination, model: penalty_and_damages) ...

## 5. Simplified-text quality (rows you reviewed)

text_ok answered on 211 rows; text needed fixing on 104 (49%).
Fields edited: consequence x66, risk_reason x64, level_teen x50, level_senior x46, level_adult x25.

**237 rows keep model-written text nobody read.** If you train the simplifier (A6/A7) on them, expect roughly the same text error rate as above to be baked in.

## 6. Class balance (final labels, train split)

Risk: safe 301, caution 58, risky 25  (total 384)

| clause type | safe | caution | risky | total |
|---|---|---|---|---|
| alterations_and_fixtures | 22 | 3 | 0 | 25 |
| dispute_resolution | 12 | 1 | 0 | 13 |
| inspection | 7 | 7 | 1 | 15 |
| lease_term | 19 | 1 | 1 | 21 |
| maintenance | 12 | 3 | 1 | 16 |
| notice_period | 12 | 3 | 1 | 16 |
| other | 108 | 7 | 5 | 120 |
| penalty_and_damages | 1 | 8 | 2 | 11 |
| permitted_use_and_occupancy | 20 | 4 | 0 | 24 |
| renewal_option | 8 | 5 | 0 | 13 |
| rent_payment | 18 | 5 | 2 | 25 |
| security_deposit | 14 | 3 | 2 | 19 |
| subletting_and_assignment | 13 | 0 | 0 | 13 |
| taxes_and_charges | 11 | 2 | 0 | 13 |
| termination | 8 | 3 | 10 | 21 |
| utilities | 16 | 3 | 0 | 19 |

Fewer than 15 train rows (a classifier will find these hard): dispute_resolution (13), penalty_and_damages (11), renewal_option (13), subletting_and_assignment (13), taxes_and_charges (13).

Languages: English 422, Gujarati 35. Gujarati rows are too few for a separate accuracy figure; keep them in the test split and read them all.

## 7. Readability (Flesch-Kincaid grade of the final text)

| text | rows | mean | median | max |
|---|---|---|---|---|
| original clause | 457 | 14.1 | 13.0 | 74.8 |
| teen | 457 | 5.6 | 5.6 | 13.9 |
| adult | 457 | 11.3 | 11.2 | 24.0 |
| senior | 457 | 7.9 | 7.8 | 15.9 |

Grade is a rough guide for English only; very short texts give extreme values.

## 8. Ready for A5 / A6 / A7?

- [x] every test row reviewed
- [x] no rows left without a label
- [x] random sample of at least 30 train rows reviewed
- [x] model-vs-you kappa at least 0.60
