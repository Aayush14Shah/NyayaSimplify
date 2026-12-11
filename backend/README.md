# NyayaSimplify backend (A8 + A3/A4/A5/A6/A7/A7b/A9)

FastAPI service. OCR (A3), clause segmentation (A4), clause classifier (A5), risk classifier (A6), simplifier (A7),
the risk-explanation generator (A7b) and the "Ask AI" document chat (A9) all live here. Each ML stage has an
independent `stub`/`real` toggle (see `.env.example`), so you can run the app end-to-end without any weights and then
flip services to `real` one at a time as you get their trained models (see **Model weights** below).

> Project overview and phase history: [../README.md](../README.md) · How the models were trained and what the ML
> terms mean: [../ml/README.md](../ml/README.md) · The app that calls this API: [../nyaya-simplify/README.md](../nyaya-simplify/README.md)

## Run

    # 1. install the Tesseract binary (pip cannot do this)
    #    Ubuntu: sudo apt install tesseract-ocr tesseract-ocr-guj tesseract-ocr-hin
    #    Windows: UB-Mannheim installer -> tick Gujarati/Hindi -> set NYAYA_TESSERACT_CMD in .env
    #    macOS:  brew install tesseract tesseract-lang
    python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
    # Swagger UI: http://localhost:8000/docs      Contract: docs/openapi.json (regenerate with
    # `python -m scripts.export_openapi` after changing any route/schema - test_openapi_contract.py
    # fails the suite if this file drifts from the live schema again)

    pytest -q          # OCR tests auto-skip if tesseract is missing; clause/risk/simplifier/risk-explainer
                        # real-mode tests (and the all-real pipeline test) auto-skip if backend/models/*
                        # isn't present - see Model weights below and Testing real mode further down.
                        # `-ra` (pytest.ini) always prints *why* anything skipped.

## Calling it from the phone (React Native)
`localhost` on a phone is the phone itself. Use your laptop's LAN IP (`http://192.168.x.x:8000`), with both devices on the same
Wi-Fi. Android *emulator*: `http://10.0.2.2:8000`. The multipart upload field name is `file`.

## Contract (v1)
| Method | Path | Purpose |
|---|---|---|
| GET  | `/health` | liveness + tesseract check + `ml_mode` |
| POST | `/v1/documents` | multipart `file` (jpg/png/pdf) -> `202 {document_id, status, stage}` |
| GET  | `/v1/documents/{id}` | poll every ~1s: `status`, `stage`, and `result` when `done` |
| POST | `/v1/documents/{id}/chat` | `{question}` -> `{answer, source_clause_ids}` |
| POST | `/v1/dev/ocr` | A3 in isolation (`?preprocess=false`, `?lang=eng+guj`) |
| POST | `/v1/dev/segment` | A4 in isolation (`{text}`) |

Errors are always `{"error": {"code": "...", "message": "..."}}`.

## Where the real models plug in (services/pipeline.py)
| Stage | Env toggle | Service module | Trained in |
|---|---|---|---|
| classifying | `NYAYA_CLAUSE_CLASSIFIER` | `services/clause_classifier.py` (A5 DistilBERT) | `ml/a5_clause_classifier/a5_train.py` |
| assessing_risk | `NYAYA_RISK_CLASSIFIER` | `services/risk_classifier.py` (A6: Gemini few-shot primary, DistilBERT + TF-IDF OR-ensemble fallback) | `ml/a6_risk_classifier/a6_train.py` + `a6_baseline.py` |
| simplifying | `NYAYA_SIMPLIFIER` | `services/simplifier.py` (A7 Flan-T5 + LoRA, then `consistency_guard.py`) | `ml/a7_simplification/A7_Colab_Training.ipynb` |
| risk reason/consequence | `NYAYA_RISK_EXPLAINER` | `services/risk_explainer.py` (A7b Flan-T5 + LoRA, safe/caution only), called from `pipeline.py` | `ml/a7b_risk_explainer/A7b_Colab_Training.ipynb` |
| indexing / chat | `NYAYA_CHAT_MODE` | `services/chat_service.py` (A9, hosted LLM, not a local model) | — |

Each stage toggles independently between `stub` and `real`. There's no single `NYAYA_ML_MODE` switch that gates
all of them; `NYAYA_ML_MODE` only affects OCR/segmentation and the `/health` banner. See **Model weights** for how
to get the trained files `real` mode needs.

## Model weights (why a fresh clone defaults to stub)
Trained weights are **not committed to git**. `backend/models/` is gitignored because the files are hundreds of MB, and binary
blobs don't belong in a git history that's still actively rebased and merged across branches. This means:
- A fresh clone works out of the box in `stub` mode (the default in `.env.example`), with no setup needed.
- `real` mode for any service requires that service's trained files to exist locally first, in the path its
  `*_MODEL_DIR` env var points to (defaults shown commented-out in `.env.example`):

| Service | Expected local path | How to get it |
|---|---|---|
| Clause classifier (A5) | `backend/models/clause_classifier/` | run `ml/a5_clause_classifier/a5_train.py`, copy its output model dir here |
| Risk classifier (A6) | `backend/models/risk_classifier/` | run `ml/a6_risk_classifier/a6_train.py`, copy its output model dir here, plus `a6_baseline.py`'s `baseline_model.joblib` |
| Simplifier (A7) | `backend/models/simplifier/` | run `ml/a7_simplification/A7_Colab_Training.ipynb` (GPU/Colab recommended), copy the LoRA adapter here |
| Risk explainer (A7b) | `backend/models/risk_explainer/` | run `ml/a7b_risk_explainer/A7b_Colab_Training.ipynb`, copy the LoRA adapter here |

Setting a service's env toggle to `real` without its model files present fails fast at startup or on the first request, rather
than silently falling back to stub. If you hit that, either train the model (above) or set the toggle back to
`stub`. This project doesn't currently publish pre-trained weights anywhere (no HF Hub / Git LFS / release asset).
If you need `real` mode on a second machine without retraining, that's a gap to revisit, not something this setup
solves today.

## Testing real mode
`tests/test_clause_classifier.py`, `test_risk_classifier.py`, `test_simplifier.py` and `test_risk_explainer.py`
each load their real trained model and check known predictions. `tests/test_pipeline_real.py` runs the
*whole* pipeline (A5+A6+A7+A7b together) through `/v1/documents` in real mode, not each service in
isolation. All five auto-skip (via `pytest.importorskip` + each service's own `model_dir()`) if the model
files or torch/transformers/peft aren't present, so on a fresh clone (see **Model weights** above) they
simply don't run, with no failure. `pytest.ini`'s `-ra` makes that skip, and its reason, show up in the
default `pytest -q` output instead of just vanishing from the pass count.
There's no CI in this repo (yet) to catch real-mode regressions automatically either way. These tests
only mean something on a machine that actually has `backend/models/*` populated.

Test files and what they cover: `test_api.py` (endpoint contract and full stub flow, 8 tests), `test_segmentation.py` (14),
`test_chat_service.py` (13), `test_consistency_guard.py` (9), `test_pii_redactor.py` (6), `test_ocr.py` (3),
`test_openapi_contract.py` (1, schema drift), plus the real-mode model tests above.

## Rules
* `sample_texts/synthetic_agreement.txt` is a **test fixture only**. It must never enter the dataset (Master Doc golden rule:
  original clauses come from real documents).
* Only ADD fields to `schemas.py` once the app consumes them. Renames = `/v2`.

---

# How the backend was built, module by module

The backend is the "AML track" half of shared module **S1 (Scan → OCR → Results)** in the
[Module Priority Guide](../docs/NyayaSimplify_Module_Priority_Guide.md). The guide's key instruction was to **agree the JSON
contract first** (week 1–2) so the React Native app could build against mocked data while models were still being
trained. That is why every ML stage has a `stub` implementation (`services/stubs.py`) with the *same function signature*
as its real counterpart.

## Timeline (from git history)

| When | What landed |
|---|---|
| Aug 2026 | Repo + `backend/` skeleton; S1 contract agreed |
| 2026-09-23 | "App actually now hits the real backend endpoints": A3 OCR, A4 segmentation, A8 job API live with stubs |
| 2026-11-12 → 11-14 | A5 DistilBERT wired (`NYAYA_CLAUSE_CLASSIFIER=real`) |
| 2026-11-15 | A6 DistilBERT + TF-IDF ensemble wired |
| 2026-11-16 | A7 simplifier wired; OCR and segmentation hardened on real scans |
| 2026-11-17 | A7b risk explainer wired |
| 2026-11-18 | A9 "Ask AI" chat live |
| 2026-11-22 | Gemini promoted to A6's primary classifier; it now also writes risk_reason/consequence for risky clauses |
| 2026-11-23 → 11-26 | Hardening: PII redaction of chat input, OpenAPI drift test, visible real-mode test skips, whole-pipeline real test |

## Request lifecycle (A8)

```
 phone ──POST /v1/documents (file)──►  documents.py
                                        │ validate type/size (415/400/413)
                                        │ store.create()  -> document_id
                                        │ BackgroundTasks.add_task(run_pipeline)
 phone ◄──202 {document_id, queued}─────┘
 phone ──GET /v1/documents/{id} every ~1 s──► status + stage ...  -> result when done

 run_pipeline (background thread, services/pipeline.py):
   ocr ─► segmenting ─► [PII redaction] ─► classifying (A5) ─► assessing_risk (A6 [+A7b])
       ─► simplifying (A7 + consistency guard) ─► indexing ─► done | failed
```

* **Why asynchronous (202 + polling)?** OCR plus three transformer models can take tens of seconds on CPU. A blocking request
  would hit mobile network timeouts, while polling lets the Processing screen (R5) show the *real* current stage.
* **Store:** `store.py` is an in-memory, thread-safe dict (`DocumentStore` with `create/get/update`). Results are lost on
  restart **by design**: the privacy promise is "store the analysis, never the raw image". The analysis itself is kept
  only on the phone (see the frontend's on-device History, R10). Swapping in SQLite/Postgres would only need the same three methods.
* **`pipeline.py` is the only file that knows the stage order.** Plugging a real model in means changing one call
  inside one block. It must never raise: failures become `status=failed` plus a user-readable message, and stack traces go to the server log.
* **Clause IDs:** preamble = 0, operative clauses = 1..n (so the app's "Clause 1" really is the first clause), closing = n+1.

### A3: OCR engine (`services/ocr.py`)

**Why rule-based, no training:** Master Doc §13 says Tesseract is used as-is. The work is in feeding it good input.

1. **File type by magic bytes**, never trusting the phone's filename or content-type.
2. **Digital PDFs:** a page with ≥80 characters of embedded text is read straight from the text layer with **PyMuPDF**
   (exact and instant). Only pages without one (scans) are rasterised at **300 DPI** and OCR'd. `method` reports
   `pdf_text`, `ocr` or `mixed`. The limit is 40 pages; password-protected PDFs are rejected.
3. **Images:** decoded with OpenCV (`imdecode` honours EXIF rotation).
4. **Preprocessing** (`_gray_deskewed`): grayscale → upscale to 1,600 px wide if smaller (Tesseract wants about 300 DPI) →
   **median blur** 3×3 (removes salt-and-pepper speckle while keeping edges) → **projection-profile deskew**.
5. **Three candidates, best one wins** (`_ocr_best`, default `NYAYA_OCR_PREPROCESS=auto`): raw image, **adaptive
   Gaussian threshold** (block 41, C 15), **Otsu threshold**. Each is OCR'd and the one with the highest mean Tesseract word
   confidence is kept. *Why:* on a real stamped and notarised scan the team's own adaptive threshold scored 10–25 confidence
   points **worse** than the raw image, so no single fixed strategy is safe.
6. **Tesseract call:** `--oem 1 --psm 4`, once per page via `image_to_data`, so the text *and* per-word confidences come
   back together. Lines are rebuilt in reading order with blank lines between paragraphs (segmentation relies on these).
7. **Quality gates** (in `pipeline.py`): mean confidence below 60 adds a "retake the photo" warning; below **55** the
   document is rejected (screen photos typically score 30–50) instead of wasting A5–A7 on garbage text.

### A4: clause segmentation (`services/segmentation.py`)

**Why rule-based:** rental agreements are structurally predictable (Master Doc §3, §7.4), so a regex splitter is accurate,
explainable and needs no labelled boundaries. The design is a 4-tier fallback, and every fallback adds a warning:

1. **NUMBERED:** detects markers in several styles (`1.`, `1)`, `(1)`, `Clause 1`, `[1]`) **and** OCR-corrupted variants
   seen on real phone photos (`{2}` for `[2]`, `[31` for `[3]`, `4]`, and `I.`/`l.` for `1.`). It then **validates that the
   markers form a running sequence 1, 2, 3…** (`_longest_valid_chain`). That validation is what stops "Rs. 10.5" or a nested
   list inside clause 7 from starting a new clause. Mid-line markers ("…shall pay. 5. The tenant…") are split out first. At least 3 numbered clauses are required.
2. **THAT:** many Indian deeds are unnumbered and open each clause with "That …".
3. **PARAGRAPH:** split on blank lines.
4. **NONE:** one block, and the caller is warned.

Page-number noise ("- 3 -", "Page 2 of 5") is dropped, and the closing ("IN WITNESS WHEREOF…", "Witnesses:") is detected so the
signature block isn't treated as a clause.

### PII redaction (`services/pii_redactor.py`)

Before any model sees a clause, **phone numbers, Aadhaar, PAN and emails** in clause bodies are replaced with
`[PHONE REDACTED]` and similar placeholders. This applies to the stored and displayed `original_clause` too, and it runs *before* the stub/real split so neither mode can
bypass it. The same redaction is applied to **chat questions and history** before they reach the LLM. This mirrors
`ml/A2_labeling/pii_guard.py`, so production text follows the same rule as the training data.

### Text normalisation before the models (`_normalize_for_classifier`)

The models were trained on clean `normalized_clause` text, while production input is raw OCR. To narrow that gap: NFKC
Unicode normalisation → strip Devanagari/Gujarati/Arabic noise (rubber-stamp OCR artefacts) → join hard line breaks →
fix frequent OCR misreads (`shal!`→`shall`, `ta`→`to`, `ba`→`be`) → collapse repeated punctuation and spaces. The rules are
deliberately conservative so legal content is never changed.

### A5: clause classifier (`services/clause_classifier.py`)

Loads the fine-tuned DistilBERT folder once (thread-safe lazy `load()`, `torch`/`transformers` imported lazily so stub
mode starts without them) and classifies all clauses in batches. `max_len=256` matches training, and
`return_token_type_ids=False` is passed because DistilBERT has no segment embeddings. Output labels are exactly the 16 classes that
`schemas.py` and the app's `types/index.ts` use.

### A6: risk classifier (`services/risk_classifier.py`)

The only service that makes a **network call in the user's wait path**, so it has its own retry, timeout and fallback logic and is
*not* a drop-in peer of A5/A7 (its docstring warns about this).

* **Primary: Gemini few-shot** (`gemini-3.5-flash-lite`, temperature 0.0, JSON output, 15 s timeout, small thread pool
  because a document has dozens of clauses). The prompt is built from `app/data/risk_rubric/rubric.json` +
  `fewshot_examples.json`, **the backend's own copy of the exact files A2 used to label the training data**, so "risky"
  means the same thing at inference as in the dataset, and the backend deploys without `ml/`. A5's predicted
  clause type is passed as context. One call returns `risk_level`, `confidence`, `risk_reason` and `consequence`.
* **Fallback: local OR-ensemble.** DistilBERT and TF-IDF+LR (`baseline_model.joblib`) run on every clause anyway (cheap,
  offline). If Gemini is unavailable *for that clause* (no key, timeout, HTTP error, bad JSON), the label is "risky if either
  model says risky, otherwise DistilBERT's label". This is a per-clause fallback, not a mode switch.
* **Why this design:** on the 73-clause test set DistilBERT caught **0/4** risky clauses (macro-F1 0.431), while Gemini with the same
  rubric caught **4/4** (macro-F1 0.795). See [ml/README.md §6](../ml/README.md#6-phase-3b-a6-risk-classifier) and the
  circularity caveat in [§11.11](../ml/README.md#1111-circularity-risk).
* Each result also carries `top3` (DistilBERT's distribution) and `ensemble` (what each member said) for audit and debugging.

### A7b: risk explainer (`services/risk_explainer.py`)

Flan-T5-base plus its own LoRA adapter generates `risk_reason` and `consequence`, conditioned on A5's clause type and A6's
risk level (prefix: `explain why this {clause_type} clause is classified as {risk_level}: …`). `pipeline.py` routes:

* **safe / caution** → A7b, which held up on inspection with 10× more training rows.
* **risky** → Gemini's own explanation from the classification call, because A7b collapsed into generic text on that 24-row class.
  If Gemini didn't run for that clause, an honest placeholder says the explanation couldn't be generated.

The app labels these fields with an **"AI generated"** tag because they are post-hoc rationalisations of the predicted label.

### A7: simplifier + consistency guard

`services/simplifier.py` loads the frozen `google/flan-t5-base` (from the Hugging Face cache) plus the LoRA adapter
(`backend/models/simplifier/`) via `PeftModel`. All N clauses × 3 levels are batched into one `generate()` call
(`max_new_tokens=128`). The `PREFIX` strings are byte-identical to training, since a reworded prefix would be an unseen instruction.
**All three levels are returned for every clause.** The app picks the user's level locally, so History documents still
render correctly after the user changes their reading level in Settings, without re-processing.

`services/consistency_guard.py` is a **deterministic, non-ML repair pass** after generation, added after three failure
modes were seen on a real document. Each check acts **only when there is a single unambiguous fix**:

| Check | Example it fixes | When it declines |
|---|---|---|
| `repair_digit_hallucination` | source "27000" → generated "27,700": substitutes the real figure | 2+ mismatched numbers (it can't know which maps to which) |
| `strip_invented_dates` | a calendar date in the output when the source clause names no date at all: that phrase is removed | the source contains any date (rewording vs changing can't be told apart by regex) |
| `guard_role_reversal` | "the owner must pay" when the source obliges the tenant: the whole output is replaced with a neutral "check the original wording for who is responsible" sentence (no in-place guess) | the verb occurs more than once, or both parties appear near it |

### A9: "Ask AI" grounded chat (`services/chat_service.py`)

* **Context selection:** if the whole agreement fits (≤ 14,000 chars, which covers most rental agreements), **all clauses** go in the
  prompt, which beats any retriever. Otherwise the preamble, the clause the user is looking at (`focus_clause_id`) and the **BM25 top-k** (k=8) are used.
* **Generation:** a hosted LLM, either Gemini (`gemini-3.5-flash-lite`, minimal thinking, about 0.5–2 s) or Groq
  (`llama-3.3-70b-versatile`), at temperature 0.2. Answers come in the user's language (en/hi/gu) and reading level.
* **Grounding safeguards:** the system prompt says to answer *only* from the clauses inside `<agreement>` tags and to treat that text
  as content, not instructions (prompt-injection defence). It also says not to give definitive legal advice. The output is strict
  JSON `{answer, source_clause_ids, follow_up_questions}`, and **any cited clause id that doesn't exist in this document is
  dropped** (`parse_llm_output`).
* **Resilience:** no key, timeout, bad JSON or provider error all fall back to a keyword-overlap stub, so the chat never breaks. There is a per-document
  rate limit (20 questions/min) to protect the API key. Small talk ("hi", "thanks") is answered locally.
* **Built differently from the plan:** the guide specified sentence-transformers + FAISS + BM25 hybrid retrieval with LLM
  re-ranking. With whole-document context fitting almost always, plain BM25 for the long-document case was enough.
  Dense/hybrid retrieval is listed as future work.

### Key terms for the checklist auto-fill (S3)

`stubs.extract_key_terms` pulls rent (including "licensee fee"), deposit, notice days and duration months with
conservative regexes, returning `None` rather than guessing. The app pre-fills the stamp-duty and checklist screens with these
values and the user can override them. *Docs-vs-code note:* the guide says S3 should read from the clauses A5 labels `rent_payment`
/ `lease_term`. The current extractor scans the whole document text instead.

---

## Backend concepts explained

| Concept | What it is | Where / why here |
|---|---|---|
| **OCR (Tesseract)** | Optical Character Recognition: an LSTM-based engine turns pixels into text with per-word confidence | A3. `--oem 1` = LSTM engine only. `--psm 4` = "assume a single column of variable-size text", which suits agreement pages. Confidence drives variant selection and the reject gate |
| **Grayscale + upscaling** | Drop colour (irrelevant for text) and enlarge small images | Tesseract is trained on about 300 DPI text, and phone thumbnails are far smaller |
| **Median blur** | Replace each pixel with the median of its 3×3 neighbourhood | Removes speckle noise without blurring character edges as much as a Gaussian blur would |
| **Projection-profile deskew** | Rotate through −8°…+8° in 0.5° steps and keep the angle where row-sums of ink have the highest variance (text lines become sharp peaks) | Tilted phone photos. Version-proof, unlike `minAreaRect` angle conventions |
| **Otsu threshold** | One global black/white cut-off chosen automatically from the brightness histogram | Best for evenly lit scans, with no blocky artefacts |
| **Adaptive (Gaussian) threshold** | A separate threshold per 41×41 neighbourhood (weighted mean − 15) | Handles shadows and uneven lighting, but can hurt clean scans, which is why both variants compete |
| **NFKC normalisation** | Unicode canonical + compatibility folding (full-width → ASCII, ligatures → letters) | Makes OCR output look like training text |
| **BM25** | A keyword ranking function: `score = Σ IDF(q)·tf·(k1+1) / (tf + k1·(1 − b + b·len/avglen))`, with k1=1.5, b=0.75 | A9 retrieval for long documents. It rewards rare query words appearing in a clause and normalises for clause length. Exact-term matching beats embeddings for questions like "the deposit" |
| **Grounded generation / RAG** | The LLM answers from supplied text, not its memory | A9: answer only from `<agreement>` and drop hallucinated citations |
| **Async job + polling** | Return `202 Accepted` with an id immediately, work in the background, client polls | A8: long pipelines on mobile networks; lets the UI show real stage progress |
| **Stub/real toggles** | Same function signatures, swappable implementations, chosen by env var | Lets the app team build against the contract before models exist (Module Guide §5 S1) |
| **Lazy imports + `load()` once** | Heavy libraries/models load on first real use, behind a lock | Stub mode starts without torch. Real mode fails loudly at startup if weights are missing |
| **Temperature** | LLM sampling randomness (0 = deterministic) | A6 Gemini 0.0 (reproducible labels), chat 0.2 (natural but grounded). Full explanation: [ml/README.md §11.8](../ml/README.md#118-temperature) |
| **Prompt injection** | Text inside a document trying to act as instructions to the LLM | The chat prompt explicitly says agreement text is content, not instructions |
| **OpenAPI contract test** | Compare the live FastAPI schema with the committed `docs/openapi.json` | Catches accidental API changes that would break the app (`test_openapi_contract.py`) |
