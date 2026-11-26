from fastapi import APIRouter, BackgroundTasks, HTTPException, UploadFile

from app.config import settings
from app.schemas import ChatRequest, ChatResponse, DocStatus, DocumentCreated, DocumentState
from app.services import chat_service
from app.services.pipeline import run_pipeline
from app.store import store

router = APIRouter(prefix="/v1/documents", tags=["documents"])

ALLOWED_PREFIXES = ("image/", "application/pdf", "application/octet-stream")  # some phones send octet-stream


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"code": code, "message": message})


@router.post("", status_code=202, response_model=DocumentCreated)
async def create_document(file: UploadFile, background: BackgroundTasks):
    """Upload a photo/PDF. Returns immediately; poll GET /v1/documents/{id} for progress."""
    if file.content_type and not file.content_type.startswith(ALLOWED_PREFIXES):
        raise _err(415, "unsupported_type", "Please upload a photo (JPG/PNG) or a PDF.")
    data = await file.read()
    if not data:
        raise _err(400, "empty_file", "The uploaded file is empty.")
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise _err(413, "file_too_large", f"File is larger than {settings.max_upload_mb} MB.")

    rec = store.create(file.filename)
    background.add_task(run_pipeline, rec.document_id, data, store)
    return DocumentCreated(document_id=rec.document_id, status=rec.status, stage=rec.stage)


@router.get("/{document_id}", response_model=DocumentState)
def get_document(document_id: str):
    rec = store.get(document_id)
    if rec is None:
        raise _err(404, "not_found", "Document not found (the server may have restarted).")
    return rec.to_state()


@router.post("/{document_id}/chat", response_model=ChatResponse)
def chat(document_id: str, body: ChatRequest):
    """Q&A grounded in THIS document only (S2/A9). Sync def on purpose: FastAPI runs it in a
    threadpool, so the blocking LLM call does not stall the event loop."""
    rec = store.get(document_id)
    if rec is None:
        raise _err(404, "not_found", "Document not found.")
    if rec.status != DocStatus.done or rec.result is None:
        raise _err(409, "not_ready", "The document is still being processed.")
    if not chat_service.check_rate_limit(document_id):
        raise _err(429, "rate_limited", "Too many questions in a short time. Please wait a minute and try again.")

    res = chat_service.answer(
        body.question,
        rec.result.clauses,
        key_terms=rec.result.key_terms,
        language=body.language,
        history=body.history,
        focus_clause_id=body.focus_clause_id,
        reading_level=body.reading_level,
    )
    return ChatResponse(
        answer=res.answer,
        source_clause_ids=res.source_clause_ids,
        ml_mode=res.ml_mode,
        follow_up_questions=res.follow_up_questions,
    )
