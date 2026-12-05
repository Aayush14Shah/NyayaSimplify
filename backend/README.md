# NyayaSimplify backend (A8 + A3/A4/A5/A6/A7)

FastAPI service. OCR (A3), clause segmentation (A4), clause classifier (A5), risk classifier (A6), simplifier (A7),
and the risk-explanation generator (A7b) all have trained models; each has an independent `stub`/`real` toggle
(see `.env.example`) so you can run the app end-to-end without any weights, then flip services to `real` one at a
time as you get their trained models (see **Model weights** below).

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
`localhost` on a phone is the phone itself. Use your laptop's LAN IP (`http://192.168.x.x:8000`) - both on the same
Wi-Fi. Android *emulator*: `http://10.0.2.2:8000`. Multipart upload field name is `file`.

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
| assessing_risk | `NYAYA_RISK_CLASSIFIER` | `services/risk_classifier.py` (A6 DistilBERT + Gemini ensemble) | `ml/a6_risk_classifier/a6_train.py` |
| simplifying | `NYAYA_SIMPLIFIER` | `services/simplifier.py` (A7 Flan-T5 + LoRA) | `ml/a7_simplification/A7_Colab_Training.ipynb` |
| risk reason/consequence | `NYAYA_RISK_EXPLAINER` | part of `services/risk_classifier.py` (A7b Flan-T5 + LoRA) | `ml/a7b_risk_explainer/A7b_Colab_Training.ipynb` |
| indexing / chat | `NYAYA_CHAT_MODE` | `services/chat_service.py` (A9, hosted LLM, not a local model) | — |

Each stage toggles independently between `stub` and `real` — there's no single `NYAYA_ML_MODE` switch that gates
all of them; `NYAYA_ML_MODE` only affects OCR/segmentation and the `/health` banner. See **Model weights** for how
to get the trained files `real` mode needs.

## Model weights (why a fresh clone defaults to stub)
Trained weights are **not committed to git** (`backend/models/` is gitignored — they're hundreds of MB, and binary
blobs don't belong in a git history that's still actively rebased/merged across branches). This means:
- A fresh clone works out of the box in `stub` mode (the default in `.env.example`) — no setup needed.
- `real` mode for any service requires that service's trained files to exist locally first, in the path its
  `*_MODEL_DIR` env var points to (defaults shown commented-out in `.env.example`):

| Service | Expected local path | How to get it |
|---|---|---|
| Clause classifier (A5) | `backend/models/clause_classifier/` | run `ml/a5_clause_classifier/a5_train.py`, copy its output model dir here |
| Risk classifier (A6) | `backend/models/risk_classifier/` | run `ml/a6_risk_classifier/a6_train.py`, copy its output model dir here |
| Simplifier (A7) | `backend/models/simplifier/` | run `ml/a7_simplification/A7_Colab_Training.ipynb` (GPU/Colab recommended), copy the LoRA adapter here |
| Risk explainer (A7b) | `backend/models/risk_explainer/` | run `ml/a7b_risk_explainer/A7b_Colab_Training.ipynb`, copy the LoRA adapter here |

Setting a service's env toggle to `real` without its model files present fails fast at startup/first request rather
than silently falling back to stub — if you hit that, either train the model (above) or set the toggle back to
`stub`. This project doesn't currently publish pre-trained weights anywhere (no HF Hub / Git LFS / release asset) —
if you need `real` mode on a second machine without retraining, that's a gap to revisit, not something this setup
solves today.

## Testing real mode
`tests/test_clause_classifier.py`, `test_risk_classifier.py`, `test_simplifier.py`, `test_risk_explainer.py`
each load their real trained model and check known predictions; `tests/test_pipeline_real.py` runs the
*whole* pipeline (A5+A6+A7+A7b together) through `/v1/documents` in real mode, not each service in
isolation. All five auto-skip (via `pytest.importorskip` + each service's own `model_dir()`) if the model
files or torch/transformers/peft aren't present - so on a fresh clone (see **Model weights** above) these
simply don't run, with no failure. `pytest.ini`'s `-ra` makes that skip, and its reason, show up in the
default `pytest -q` output instead of just vanishing from the pass count.
There's no CI in this repo (yet) to catch real-mode regressions automatically either way - these tests
only mean something on a machine (like this one) that actually has `backend/models/*` populated.

## Rules
* `sample_texts/synthetic_agreement.txt` is a **test fixture only**. It must never enter the dataset (Master Doc golden rule:
  original clauses come from real documents).
* Only ADD fields to `schemas.py` once the app consumes them. Renames = `/v2`.
