# NyayaSimplify

**A rental-agreement analyser for tenants: scan your agreement, understand every clause in plain language, see at a
glance which clauses could hurt you, and get walked through what to do next.**

*"Nyaya"* means justice. MSc IT / Integrated MCA Semester 9 combined project, **Applied/Advanced Machine Learning +
React Native Mobile Development**, L.J. School of Computer Applications, LJ University (Group 9, academic year 2025–26).

This README is the hub. The detail lives in three area READMEs:

| Read this | For |
|---|---|
| [ml/README.md](ml/README.md) | How the dataset was built and every model trained and evaluated (A1, A2, A5, A6, A7, A7b, A10), plus **all ML concepts explained** (Cohen's kappa, Flesch-Kincaid, temperature, self-consistency, circularity risk, cross-validation, class weights, macro-F1, TF-IDF+LR, hyperparameters, DistilBERT, Flan-T5, LoRA, …) |
| [backend/README.md](backend/README.md) | The FastAPI service: OCR, segmentation, model wiring, Gemini fallback logic, consistency guard, "Ask AI" chat, and how to run and test it |
| [nyaya-simplify/README.md](nyaya-simplify/README.md) | The Expo / React Native app: every screen (R1–R17), the checklist journey, stamp duty, finder, multilingual, on-device history |
| [ml/a7_simplification/a7_outputs/adapter/README.md](ml/a7_simplification/a7_outputs/adapter/README.md) | Model card for the A7 simplification LoRA adapter |

The two planning documents everything below refers to:
[Master Project Document](docs/NyayaSimplify_Master_Project_Document.md) (the *why* and the design, cited as "Master Doc §N")
and [Module Priority Guide](docs/NyayaSimplify_Module_Priority_Guide.md) (the *what, in which order*: module codes R#, A#, S#).
The final write-up is in [docs/NyayaSimplify_AML_Final.docx](docs/NyayaSimplify_AML_Final.docx).

---

## Contents
1. [The W's: what, why, who, where, when, how](#1-the-ws)
2. [System architecture](#2-system-architecture)
3. [How each phase was executed](#3-how-each-phase-was-executed)
4. [Module map: every module, its status and where it lives](#4-module-map)
5. [Results summary](#5-results-summary)
6. [Concept index](#6-concept-index)
7. [Repository layout](#7-repository-layout)
8. [Quick start](#8-quick-start)
9. [Standing rules, privacy and honesty](#9-standing-rules-privacy-and-honesty)
10. [Where the code differs from the planning docs](#10-where-the-code-differs-from-the-planning-docs)

---

## 1. The W's

### What
A mobile app (Expo/React Native) plus a Python backend (FastAPI) that takes a photo or PDF of a **residential rental /
leave-and-licence agreement** and:

1. **Reads it.** OCR (Tesseract + OpenCV, or the PDF's text layer) and rule-based clause splitting.
2. **Labels each clause** with one of 16 types: a fine-tuned **DistilBERT**.
3. **Flags risk** for the tenant as safe / caution / risky: rubric-anchored **Gemini** with a local DistilBERT + TF-IDF fallback.
4. **Rewrites it** for a teen, an adult or a senior citizen: **Flan-T5 + LoRA**, followed by a deterministic fact-repair pass.
5. **Explains the risk** ("why" and "what happens if you don't comply"): a second Flan-T5 LoRA adapter.
6. **Answers questions** about *this* agreement only, citing the clauses it used ("Ask AI").
7. **Guides what comes next** with no ML involved: a 6-phase checklist, Gujarat stamp-duty estimator, document tracker,
   notary/registrar/police-station finder, and statutory key dates.

One-line pitch (Master Doc §1): *"Scan your rental agreement, understand it in plain language, and know instantly which
clauses could hurt you before you sign."*

### Why
* **The problem (Master Doc §2):** most tenants sign without understanding that a 7-day notice or a 2% monthly late fee is
  abnormal. A lawyer costs about ₹2,000–10,000 for a routine 11-month lease, so nobody hires one.
* **Why only rental agreements (§3):** about 16 clause types repeat across almost every agreement, so the problem is
  tractable in a semester. It is relatable, lower-stakes than sale deeds, and real documents are obtainable.
* **Why not just ChatGPT? (§4, answered honestly):** camera OCR is table stakes, not a moat. The defensible edge is that
  **this is for someone who doesn't know what to ask.** Colour-coded risk cards surface problems without the user
  writing a good prompt. The checklist, finder and stamp-duty features (added after an advocate's feedback, see the
  [Feature Spec](docs/NyayaSimplify_Feature_Spec.docx)) are things a generic chatbot cannot do.
* **Why a mix of rules and ML (§3):** rules where the structure is predictable (clause boundaries, deadlines, stamp duty),
  trained models where language understanding is needed (type, risk, simplification). This is a deliberate design choice.

### Who
* **For:** tenants in Gujarat, especially first-time renters, people with low legal literacy, and seniors (hence the three
  reading levels and Hindi/Gujarati UI).
* **Built by:** a small student team (Group 9; team list and guide in [docs/NyayaSimplify_AML_Final.docx](docs/NyayaSimplify_AML_Final.docx)),
  split into the two independent tracks the Module Priority Guide defines: **React Native** (everything the user sees)
  and **AML** (everything that reads and understands the document, plus the API). The two meet only at the API contract.

### Where
* **Jurisdiction:** **Gujarat, India, residential only.** 19 real agreements from 8 districts (Ahmedabad, Vadodara, Surat,
  Jamnagar, Rajkot, Gandhinagar, Bharuch, Kheda). Risk norms are only valid there (Master Doc §3, §19).
* **Compute:** A5/A6 trained on a local CPU. A7/A7b trained on a **Google Colab GPU**, because local CPU was measured at about 22.7 h
  for A7's cross-validation. The backend runs on a laptop and the phone talks to it over Wi-Fi.
* **Hosted APIs:** Google **Gemini** (A2 labelling, A6 primary risk path, A10 baseline, chat) and optionally **Groq** (chat).

### When
Aug–Dec 2026, following the 12-week plan of Master Doc §16 and Guide §6. Detail is in [§3](#3-how-each-phase-was-executed).

| Period | Milestone |
|---|---|
| 2026-08-15 | Repository created |
| late Aug | App shell, Home, Scan, Processing, Results (against mock data) |
| 2026-09-23 | App calls the **real backend** (OCR + segmentation + stub models) |
| 2026-09-24 → 10-07 | Dataset profiled; `lease_term` replaces `registration_and_stamp_duty`; rubric v2.1; Gemini few-shot labelling |
| 2026-11-03 | Human-review queue and QA report |
| 2026-11-12 → 11-17 | A5 → A6 → A7 → A7b trained and wired |
| 2026-11-17 → 11-22 | Multilingual, Ask AI, finder, History, Visit Kit; Gemini becomes A6's primary path |
| 2026-11-23 → 12-05 | Hardening (PII in chat, API contract test, real-mode tests), report and demo |

### How
Two parallel tracks joined by one early-agreed JSON contract (Guide §5, S1). Every ML stage ships with a **stub** having the
same signature, so the app was built and demoed before any model existed, and real models were swapped in one at a time
behind environment toggles. Details: [§2](#2-system-architecture) and [§3](#3-how-each-phase-was-executed).

---

## 2. System architecture

```
┌──────────────── nyaya-simplify/ (Expo app) ────────────────┐
│ Scan/Upload ─► Processing ─► Results ─► Clause detail      │
│      │            ▲ polls       │  └─► Ask AI chat         │
│      │            │ stage       └─► Checklist journey      │
│      │            │                 (stamp duty, finder,   │
│      │            │                  key dates: no ML)     │
└──────┼────────────┼────────────────────────────────────────┘
       │ POST /v1/documents (photo/PDF)    GET /v1/documents/{id}   POST …/chat
┌──────▼────────────┴──────── backend/ (FastAPI) ────────────┐
│ A3 OCR  PyMuPDF text layer | OpenCV deskew + 3 variants    │
│         + Tesseract, best confidence wins, reject < 55     │
│ A4 Segmentation  numbered (sequence-validated) → "That…"   │
│         → paragraphs → single block                        │
│ PII redaction (phone, Aadhaar, PAN, email)                 │
│ A5 Clause type      DistilBERT (16 classes)                │
│ A6 Risk level       Gemini + rubric  │ fallback: DistilBERT│
│                                       │ OR TF-IDF+LR        │
│ A7b Risk reason/consequence  Flan-T5 + LoRA #2 (safe/caution)│
│                              Gemini's own text (risky)     │
│ A7 Simplify ×3 levels  Flan-T5 + LoRA #1 → consistency guard│
│ A9 Ask AI   whole doc or BM25 top-k → Gemini/Groq JSON     │
│             → drop citations of non-existent clauses       │
└────────────────────────────────────────────────────────────┘
          ▲ trained/evaluated by
┌─────────┴──────────── ml/ ─────────────────────────────────┐
│ A1 real clauses → A2 Gemini few-shot labels + human review │
│ → rental_dataset_labeled_v2.csv → A5/A6/A7/A7b → A10 eval  │
└────────────────────────────────────────────────────────────┘
```

---

## 3. How each phase was executed

The Master Doc (§16) plans six phases. This is what actually happened in each, mapped to the Guide's module codes.

### Phase 1: Setup and collection (weeks 1–2; Aug–Sep 2026)
* **React Native:** R1 Expo project and navigation shell, R2 API client **against mocked JSON**, R3 Home, R4 Scan/Upload.
* **AML:** **A1** real agreements collected, redacted and copied clause by clause into a spreadsheet (manual on purpose: "too few,
  too varied documents for automated extraction"). Profiled with notebooks for missing values, category fragmentation, a
  PII scan and length outliers. Commercial agreements were dropped. **A3** OCR built independently (it needs no data).
* **Shared:** the **S1 JSON contract** agreed, so both tracks could proceed in parallel.
* **Key decision:** the planned class `registration_and_stamp_duty` had *zero* real examples (Gujarat agreements carry stamp
  duty on the e-stamp certificate, not in a clause), so it was **replaced with `lease_term`**, and stamp duty moved to an app
  rule table (R12). → [ml/README.md §3](ml/README.md#3-phase-1-a1-data-collection)

### Phase 2: Dataset generation (weeks 2–4; Oct–early Nov 2026)
* **AML, A2:** each real clause was sent to **Gemini** with five of the Master Doc §10 upgrades over plain zero-shot:
  **rubric-anchored** prompt (norms derived from the train split only), **9 few-shot** examples, **chain-of-thought**
  (reasoning before label, order checked in code), **schema validation with automatic re-prompting**, and **self-consistency** (main
  pass at temperature 0 plus a vote at 0.7). A PII guard blocks any clause that still contains personal data.
* **Human review** was prioritised like active learning: every test row, every uncertain or vote-split row, and rows caught by
  automatic audits (danger words labelled "safe", invented terms or numbers in the simplification), plus a blind random sample.
* **Result:** 457 clauses. Model-vs-human **Cohen's κ 0.65** (weighted 0.76), about 94% estimated accuracy on unread rows, all 73
  test rows human-checked. → [ml/README.md §4](ml/README.md#4-phase-2-a2-dataset-generation)
* **React Native in parallel:** R5 Processing, R6 Results built against the dataset's sample rows; R8 checklist (no ML).
  **AML:** A4 segmentation; A8 endpoints with stubs.

### Phase 3: Backend and ML (weeks 4–8; mid-Nov 2026)
* **A5 clause classifier:** DistilBERT with class-weighted loss, grouped 5-fold CV, test used once. **0.814 test macro-F1**,
  beating a TF-IDF+LR baseline (0.758) and Gemini zero-shot (0.754).
* **A6 risk classifier:** the same recipe failed on the rare class (24 risky training rows, **0/4** risky test clauses found). After
  an honest comparison, **rubric-anchored Gemini** (4/4, macro-F1 0.795) became primary, with the local ensemble as fallback.
* **A7 simplifier:** **one** Flan-T5-base with **one** LoRA adapter (r=16) and three instruction prefixes. ROUGE-L 0.435, and reading
  grades 5.7 / 10.8 / 8.1 track the human references.
* **A7b explainer** (not in the original spec): a second LoRA adapter generating risk reason and consequence. Used only for
  safe/caution after it proved unreliable on risky clauses.
* **A9 Ask AI:** grounded chat (whole document or BM25), hosted LLM, citation filtering.
* **React Native:** R7 Clause Detail, R9 Chat, R10 History, R11 finder. → [ml/README.md §5–§8](ml/README.md#5-phase-3a-a5-clause-type-classifier)

### Phase 4: Integration (weeks 8–11; Nov 17–22)
* Each model swapped from `stub` to `real` behind its own env toggle. Production OCR text normalised to look like training
  text. A **consistency guard** added after real-document failures (₹27,000 → ₹27,700, invented dates, landlord/tenant swaps).
* S2 chat wired end to end, S3 stamp-duty auto-fill from extracted rent and term, S4 Hindi/Gujarati. Gemini wired into A6.
  → [backend/README.md](backend/README.md#how-the-backend-was-built-module-by-module)

### Phase 5: Testing and evaluation (weeks 9–11; Nov 20–26)
* **A10:** the honest zero-shot comparison the Master Doc insists on (§18). Fine-tuning won on clause type, the LLM won on risk,
  they tied on simplification ROUGE-L (only A7 separated the three reading levels), and the LLM kept numbers better.
  → [ml/README.md §9](ml/README.md#9-phase-5-a10-zero-shot-baseline-and-evaluation)
* Backend test suite (about 60 tests): API contract, segmentation, chat, consistency guard, PII, OCR, an **OpenAPI drift test**, and
  real-model tests including a whole-pipeline test that skips visibly when weights are absent.

### Phase 6: Report and demo (weeks 11–12; Dec 2026)
* AML report and presentations in [docs/](docs/). Repo clean-up (superseded datasets archived, stray model files untracked).
  Reproducibility gap documented (weights are not published).

---

## 4. Module map

✅ done · ◐ done differently from the plan · ✗ not found in code

### AML track (Guide §4)
| Code | Module | Pri | Status | Where | Detail |
|---|---|---|---|---|---|
| A1 | Data collection and clause spreadsheet | P0 | ✅ | `ml/data/archive/` | [ml §3](ml/README.md#3-phase-1-a1-data-collection) |
| A2 | Dataset generation (few-shot LLM + human review) | P0 | ✅ | `ml/A2_labeling/` | [ml §4](ml/README.md#4-phase-2-a2-dataset-generation) |
| A3 | OCR engine | P0 | ✅ | `backend/app/services/ocr.py` | [backend](backend/README.md#a3-ocr-engine-servicesocrpy) |
| A4 | Clause segmentation | P0 | ✅ | `backend/app/services/segmentation.py` | [backend](backend/README.md#a4-clause-segmentation-servicessegmentationpy) |
| A5 | Clause classifier (DistilBERT) | P1 | ✅ | `ml/a5_clause_classifier/`, `services/clause_classifier.py` | [ml §5](ml/README.md#5-phase-3a-a5-clause-type-classifier) |
| A6 | Risk classifier | P1 | ◐ Gemini primary, DistilBERT+TF-IDF fallback | `ml/a6_risk_classifier/`, `services/risk_classifier.py` | [ml §6](ml/README.md#6-phase-3b-a6-risk-classifier) |
| A7 | Simplification (Flan-T5 + LoRA) | P1 | ✅ | `ml/a7_simplification/`, `services/simplifier.py` | [ml §7](ml/README.md#7-phase-3c-a7-simplification-model) |
| A7b | Risk explanation generator (added) | P1/P2 | ✅ safe/caution only | `ml/a7b_risk_explainer/`, `services/risk_explainer.py` | [ml §8](ml/README.md#8-phase-3d-a7b-risk-explanation-generator) |
| A8 | FastAPI backend | P1 | ✅ | `backend/app/` | [backend](backend/README.md#request-lifecycle-a8) |
| A9 | Document Q&A | P2 | ◐ BM25 + hosted LLM (no FAISS) | `services/chat_service.py` | [backend](backend/README.md#a9-ask-ai-grounded-chat-serviceschat_servicepy) |
| A10 | Zero-shot baseline and evaluation | P2 | ✅ (Gemini, not Claude/GPT) | `ml/a10_zero_shot_eval/` | [ml §9](ml/README.md#9-phase-5-a10-zero-shot-baseline-and-evaluation) |
| A11 | Ask-before-you-sign questions | P3 | not built (chat offers follow-up questions instead) | — | — |

### React Native track (Guide §3) and shared modules (§5)
| Code | Module | Status | Code | Code | Module | Status |
|---|---|---|---|---|---|---|
| R1 | Setup and navigation | ✅ | | R10 | History (on-device) | ✅ |
| R2 | API layer (mock → real) | ✅ | | R11 | Notary/registrar/police finder | ◐ OSM + Maps links, not Google Places |
| R3 | Home | ✅ | | R12 | Stamp duty + documents | ✅ |
| R4 | Scan / Upload | ✅ | | R13 | Settings | ✅ |
| R5 | Processing | ✅ | | R14 | Vault / comparison | ✗ no comparison screen found |
| R6 | Results | ◐ level set in Settings, not toggled | | R15 | Multilingual toggle | ✅ |
| R7 | Clause detail | ✅ | | R16 | General-clauses reference | ✗ not found |
| R8 | Checklist (6 phases) | ✅ extended | | R17 | Key dates engine (added) | ✅ |
| R9 | Chat | ✅ | | S1–S4 | Scan→Results, Chat, Auto-fill, Multilingual | ✅ |

Full screen-by-screen detail: [nyaya-simplify/README.md](nyaya-simplify/README.md#module-by-module).

---

## 5. Results summary

All test numbers are on the **73-clause held-out test set from 4 agreements never seen in training**, evaluated once.

| Task | Model | Test result | Comparison |
|---|---|---|---|
| Clause type (16 classes) | **DistilBERT (A5)** | acc 0.863 · **macro-F1 0.814** · κ 0.849 | TF-IDF+LR 0.758 · Gemini zero-shot 0.754 |
| Risk level (3 classes) | **Gemini + rubric (A6 primary)** | acc 0.863 · **macro-F1 0.795** · risky 4/4 | DistilBERT 0.431 (0/4) · OR-ensemble 0.545 (1/4) |
| Simplification | **Flan-T5 + LoRA (A7)** | ROUGE-L 0.435 · FK grade teen 5.7 / adult 10.8 / senior 8.1 (original 13.4) | Gemini zero-shot ROUGE-L 0.442, but FK 8.5 / 9.5 / 9.1 (no persona separation) |
| Fact retention | A7 + consistency guard | ≥3-digit numbers kept: 0.88 / 0.93 / 0.89 | Gemini zero-shot 0.99–1.00 |
| Label quality | Gemini vs human reviewer (A2) | Cohen's κ 0.65 (weighted 0.76) | about 94% accuracy on a blind sample |

**Caveat:** every Gemini-vs-labels number is subject to **circularity**, because Gemini also drafted the labels. See
[ml/README.md §11.11](ml/README.md#1111-circularity-risk).

---

## 6. Concept index

Every concept used in the project, where it is explained, and where it is used.

| Concept | Used in | Explained in |
|---|---|---|
| Cohen's kappa (and weighted kappa) | A2 QA gate, A5/A6 evaluation | [ml §11.7](ml/README.md#117-cohens-kappa-κ) |
| Flesch-Kincaid readability, SMOG | A2 QA, A7 evaluation, A10 | [ml §11.17](ml/README.md#1117-flesch-kincaid-readability), [§11.18](ml/README.md#1118-smog-index) |
| Temperature | A2 (0.0 / 0.7), A6 Gemini (0.0), chat (0.2) | [ml §11.8](ml/README.md#118-temperature) |
| Self-consistency (voting) | A2 labelling | [ml §11.9](ml/README.md#119-self-consistency-voting) |
| Circularity risk | A6 Gemini eval, A10, A7 references, A7b | [ml §11.11](ml/README.md#1111-circularity-risk) |
| Cross-validation (grouped 5-fold), data leakage | A5, A6, A7, A7b, baselines | [ml §11.3](ml/README.md#113-cross-validation-grouped-5-fold), [§11.2](ml/README.md#112-grouped-split-and-data-leakage) |
| Class weights | A5, A6, baselines | [ml §11.6](ml/README.md#116-class-weights) |
| Precision, recall, per-class F1, macro-F1, confusion matrix | all classifiers | [ml §11.4–11.5](ml/README.md#115-f1-per-class-f1-and-macro-f1) |
| TF-IDF + logistic regression (balanced) | A5/A6 baselines, A6 fallback | [ml §11.10](ml/README.md#1110-tf-idf--logistic-regression-with-balanced-class-weights) |
| Hyperparameters | all training scripts | [ml §11.12](ml/README.md#1112-hyperparameters) |
| DistilBERT | A5, A6 | [ml §11.13](ml/README.md#1113-distilbert) |
| Flan-T5 | A7, A7b | [ml §11.14](ml/README.md#1114-flan-t5) |
| LoRA / PEFT | A7, A7b | [ml §11.16](ml/README.md#1116-lora--peft) |
| Fine-tuning vs zero/few-shot | whole project | [ml §11.1](ml/README.md#111-fine-tuning-vs-training-from-scratch-vs-zerofew-shot) |
| Overfitting | A6, A7 check | [ml §11.15](ml/README.md#1115-overfitting) |
| ROUGE-L, digit-preservation rate | A7, A7b, A10 | [ml §11.19–11.20](ml/README.md#1119-rouge-l) |
| Rubric-anchored / chain-of-thought / structured-output prompting | A2, A6 | [ml §11.22](ml/README.md#1122-rubric-anchored-chain-of-thought-and-structured-output-prompting) |
| Post-hoc rationalisation | A7b | [ml §11.21](ml/README.md#1121-post-hoc-rationalisation) |
| OR-ensemble | A6 fallback | [ml §11.23](ml/README.md#1123-or-ensemble) |
| Wilson score interval | A2 QA | [ml §11.24](ml/README.md#1124-wilson-score-interval) |
| OCR, deskew, Otsu / adaptive threshold, median blur | A3 | [backend concepts](backend/README.md#backend-concepts-explained) |
| BM25, grounded generation, prompt injection | A9 | [backend concepts](backend/README.md#backend-concepts-explained) |
| Async jobs and polling, stub/real toggles | A8, R5 | [backend concepts](backend/README.md#backend-concepts-explained) |
| Expo, expo-router, Context, AsyncStorage, mock-first | R1–R17 | [frontend concepts](nyaya-simplify/README.md#frontend-concepts-explained) |

---

## 7. Repository layout

```
NyayaSimplify/
├── docs/                 Master Doc, Module Priority Guide, Feature Spec, AML report + slides
├── ml/                   dataset + training/eval scripts (README: ml/README.md)
│   ├── data/archive/       A1 raw spreadsheet + profiling notebooks
│   ├── A2_labeling/        A2 Gemini labelling pipeline, exports/rental_dataset_labeled_v2.csv (canonical)
│   ├── a5_clause_classifier/  a6_risk_classifier/  a7_simplification/  a7b_risk_explainer/  a10_zero_shot_eval/
├── backend/              FastAPI service (README: backend/README.md)
│   ├── app/{main,config,schemas,store}.py, routers/, services/, data/risk_rubric/
│   ├── tests/  scripts/  sample_texts/  docs/openapi.json
│   └── models/           (gitignored) trained weights go here
├── nyaya-simplify/       Expo app (README: nyaya-simplify/README.md)
│   ├── app/ screens/ components/ contexts/ services/ constants/ utils/ i18n/ types/
└── claude/               code-review notes (A5)
```

---

## 8. Quick start

```bash
# Backend (stub mode works with no model weights)
cd backend && python -m venv .venv && .venv\Scripts\activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt && cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000        # needs the Tesseract binary, see backend/README.md

# App
cd nyaya-simplify && npm install
echo EXPO_PUBLIC_USE_MOCK=false > .env                           # omit to run on mock data
npx expo start
```

Turning on real models (`NYAYA_CLAUSE_CLASSIFIER=real`, etc.) needs the trained weights in `backend/models/*`. They are not
in git; see [backend/README.md › Model weights](backend/README.md#model-weights-why-a-fresh-clone-defaults-to-stub). An API key
(`GEMINI_API_KEY` or `GROQ_API_KEY`) enables Ask AI and the Gemini risk path.

---

## 9. Standing rules, privacy and honesty

* **Golden rule:** clause text is always real. Only labels and simplifications are AI-assisted (Master Doc §3).
  `backend/sample_texts/synthetic_agreement*.txt` are test fixtures only.
* **Privacy, as actually implemented:** the server keeps an analysis in memory only and **never stores the image**. History
  lives on the user's phone and can be turned off. Phone, Aadhaar, PAN and email are redacted from clauses and chat questions
  before any model or LLM sees them. Training data was redacted before labelling, and a PII guard blocked anything that slipped through.
* **Split by agreement, test once, report honestly:** including results that don't favour our own models (A6, A10).
* **Not legal advice:** every screen says so. Model-written explanations carry an "AI generated" tag.
* **Limits:** 457 clauses from 19 Gujarat agreements. Thin classes. 35 Gujarati rows. Weights are not published.

---

## 10. Where the code differs from the planning docs

Where the docs and the code disagree, **the code is the source of truth**:

| Plan says | Code does | Why |
|---|---|---|
| A6 = fine-tuned DistilBERT | Gemini few-shot primary, local ensemble fallback | DistilBERT found 0/4 risky test clauses |
| A9 = sentence-transformers + FAISS + BM25 + re-ranking | whole document in context, BM25 for long documents, hosted LLM | rental agreements almost always fit in context |
| A10 compares against Claude/GPT | compares against Gemini | consistency with the rest of the project (caveat: same model family that drafted the labels) |
| R6 Teen/Adult/Senior toggle on Results | level set in Settings, shown read-only; backend returns all 3 levels | History documents stay valid after a level change |
| R11 Google Places | OpenStreetMap snapshot + live Overpass + Google Maps deep links | no official API; free and offline |
| S3 rent/term from `rent_payment` / `lease_term` clauses | regex over the whole document (`stubs.extract_key_terms`), user can override | not yet switched to classifier-based extraction |
| Dataset "scaled to 500–600 with synthetic variations" | 457 real clauses, no synthetic augmentation | keeps the golden rule intact |
| R14 comparison marked done | no comparison screen found | — |
