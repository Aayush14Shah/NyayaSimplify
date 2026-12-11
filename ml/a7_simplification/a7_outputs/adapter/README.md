---
base_model: google/flan-t5-base
library_name: peft
tags:
- base_model:adapter:google/flan-t5-base
- lora
- transformers
---

# Model Card: NyayaSimplify A7 simplification adapter

A **LoRA adapter for `google/flan-t5-base`** that rewrites a clause from an Indian (Gujarat) residential rental /
leave-and-licence agreement into plain English at one of **three reading levels**: teenager, adult or senior citizen. It
is module **A7** of NyayaSimplify. See the [project README](../../../../README.md) and the
[ML README §7](../../../README.md#7-phase-3c-a7-simplification-model) for the full story.

## Model Details

### Model Description

One shared adapter learns all three styles. The level is chosen by an **instruction prefix** on the input, not by separate
models or adapters:

| Level | Exact input prefix (must be byte-identical at inference) |
|---|---|
| teen | `simplify for a teenager: <clause>` |
| adult | `simplify for an adult: <clause>` |
| senior | `simplify for a senior citizen: <clause>` |

- **Developed by:** NyayaSimplify team (Group 9, L.J. School of Computer Applications, LJ University), as an academic project
- **Model type:** sequence-to-sequence (encoder-decoder) LoRA adapter, PEFT `LORA`, task type `SEQ_2_SEQ_LM`
- **Language(s) (NLP):** English (trained on English text; Gujarati clauses were translated to English first)
- **License:** not specified (the base model `google/flan-t5-base` is Apache-2.0)
- **Finetuned from model:** `google/flan-t5-base` (about 248M parameters, frozen)

### Model Sources

- **Repository:** this repo, `ml/a7_simplification/`, with training code in `a7_train.py` and `A7_Colab_Training.ipynb`
- **Serving code:** `backend/app/services/simplifier.py`

## Uses

### Direct Use

Produce plain-language rewrites of single rental-agreement clauses for tenants, at a chosen reading level.

### Downstream Use

Used inside the NyayaSimplify backend pipeline: every clause is simplified at all three levels in one batched `generate()`
call, then passed through a **deterministic consistency guard** (`backend/app/services/consistency_guard.py`) that repairs a
single corrupted number, strips invented dates and neutralises landlord/tenant role swaps. **Use the guard with this model.**

### Out-of-Scope Use

- Legal advice, or any use where the rewrite replaces reading the original clause
- Commercial leases, other Indian states' agreements, or other document types (the norms and style were learned from Gujarat residential agreements only)
- Non-English input
- Whole documents (the input is truncated at 256 tokens; it is meant for one clause at a time)

## Bias, Risks, and Limitations

- **Small data:** 384 training clauses (1,152 pairs) from 15 agreements, so wording outside these templates may simplify poorly.
- **Fact drift:** abstractive generation can alter figures. Digit preservation on the test set is 0.88 / 0.93 / 0.89 for
  teen / adult / senior, against 0.99–1.00 for Gemini zero-shot.
- **Reference bias:** the target texts were drafted by Gemini and corrected by humans; 237 training rows were not read line by line.
- **Readability formulas** (Flesch-Kincaid, SMOG) are rough guides and can't judge meaning.

### Recommendations

Always show the original clause next to the rewrite, run the consistency guard, and label output as AI-generated and not legal advice.

## How to Get Started with the Model

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
from peft import PeftModel

base = AutoModelForSeq2SeqLM.from_pretrained("google/flan-t5-base")
model = PeftModel.from_pretrained(base, "ml/a7_simplification/a7_outputs/adapter").eval()
tok = AutoTokenizer.from_pretrained("ml/a7_simplification/a7_outputs/adapter")

text = "simplify for a teenager: The Licensee shall pay a monthly licence fee of Rs. 12000/- on or before the 5th day of every month."
ids = model.generate(**tok(text, return_tensors="pt", truncation=True, max_length=256), max_new_tokens=128)
print(tok.decode(ids[0], skip_special_tokens=True))
```

The adapter weights file (`adapter_model.safetensors`) is gitignored. Train it with the notebook or obtain it from the team.
Only the config and tokenizer files are committed.

## Training Details

### Training Data

`ml/A2_labeling/exports/rental_dataset_labeled_v2.csv`: 457 real clauses from 19 Gujarat agreements, split **by agreement**
into 384 train / 73 test. The input is `normalized_clause` (an English translation for the 35 Gujarati rows). The targets are the
human-corrected `final_level_teen`, `final_level_adult` and `final_level_senior` columns. Each row becomes 3 pairs, giving
1,152 train pairs and 219 test pairs.

### Training Procedure

#### Preprocessing

The input is the prefix plus the clause, truncated to 256 tokens. Targets are truncated to 128 tokens, and padding tokens are set to −100 so they are ignored by the loss.

#### Training Hyperparameters

- **Training regime:** fp32, AdamW on adapter parameters only
- LoRA: r = 16, α = 32, dropout 0.05, target modules `q`, `v` (about 1.77M trainable parameters, about 0.7% of the total)
- Learning rate 1e-4, linear schedule with 10% warm-up, weight decay 0.01
- Batch size 8, 10 epochs (fixed in advance, same in CV and in the final run), seed 42

#### Speeds, Sizes, Times

Trained on a Google Colab GPU. A local CPU measured 22.6 min per epoch, which made full 5-fold CV (about 22.7 h) impractical there.

## Evaluation

### Testing Data, Factors & Metrics

#### Testing Data

73 held-out clauses from 4 agreements never seen in training (219 outputs), evaluated once. A grouped 5-fold CV on the training set was also run.

#### Factors

Results are broken down by reading level (teen / adult / senior).

#### Metrics

- **ROUGE-L** (longest-common-subsequence F-measure vs the reference): content overlap
- **Flesch-Kincaid grade** and **SMOG index**: readability. The original clauses average a grade of 13.4
- **Digit-preservation rate**: the share of ≥3-digit numbers in the source that survive into the output (fidelity of rent, deposit and years)

### Results

| Level | FK grade (reference) | SMOG | ROUGE-L | Digit preservation |
|---|---|---|---|---|
| teen | 5.74 (5.48) | 8.27 | 0.404 | 0.877 |
| adult | 10.81 (10.83) | 12.01 | 0.505 | 0.932 |
| senior | 8.14 (7.45) | 10.06 | 0.396 | 0.890 |
| **overall** | | | **0.435** (CV mean 0.431) | |

Digit-preservation figures are from `a7_rescore.py`, after a thousands-separator bug fix. The older values in `../test_results.json` predate that fix.

#### Summary

The generated reading grades closely track the human references, so the single adapter learned three distinct styles. CV and test
ROUGE-L agree, showing no overfitting gap. The validation curve was still rising at epoch 10. Against Gemini zero-shot, ROUGE-L is similar
(0.435 vs 0.442), but only this adapter separates the three personas (Gemini: 8.5 / 9.5 / 9.1), while Gemini preserves numbers better.

## Technical Specifications

### Model Architecture and Objective

T5 encoder-decoder with low-rank adapters `ΔW = (α/r)·B·A` added to the attention query and value projections. The objective is token-level cross-entropy on the target simplification.

### Compute Infrastructure

#### Hardware

Google Colab GPU for training. Inference runs on CPU in the backend.

#### Software

PyTorch, Hugging Face Transformers, PEFT, `textstat` and `rouge_score` (for evaluation).

## Model Card Contact

NyayaSimplify team, via the repository.

### Framework versions

- PEFT 0.21.3
