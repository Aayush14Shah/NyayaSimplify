# NyayaSimplify backend (A8 skeleton + A3/A4)

FastAPI service. Right now: real OCR (A3) + real clause segmentation (A4) + **stub** classifier/risk/simplifier/Q&A
so the React app can run end-to-end. Every stub sits behind the same signature the real model will have.

## Run

    # 1. install the Tesseract binary (pip cannot do this)
    #    Ubuntu: sudo apt install tesseract-ocr tesseract-ocr-guj tesseract-ocr-hin
    #    Windows: UB-Mannheim installer -> tick Gujarati/Hindi -> set NYAYA_TESSERACT_CMD in .env
    #    macOS:  brew install tesseract tesseract-lang
    python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
    # Swagger UI: http://localhost:8000/docs      Contract: docs/openapi.json

    pytest -q          # 21 tests; OCR tests auto-skip if tesseract is missing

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
| Stage | Replace | With (owner module) |
|---|---|---|
| classifying | `stubs.classify_clause` | A5 DistilBERT wrapper |
| assessing_risk | `stubs.assess_risk` | A6 DistilBERT wrapper |
| simplifying | `stubs.simplify` | A7 Flan-T5 + LoRA wrapper |
| indexing / chat | `stubs.answer_question` | A9 embeddings + FAISS + BM25 |

Flip `NYAYA_ML_MODE=real` only when all of the above are real; the app shows a banner while it says `stub`.

## Rules
* `sample_texts/synthetic_agreement.txt` is a **test fixture only**. It must never enter the dataset (Master Doc golden rule:
  original clauses come from real documents).
* Only ADD fields to `schemas.py` once the app consumes them. Renames = `/v2`.
