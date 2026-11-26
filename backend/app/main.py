from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.routers import dev, documents
from app.schemas import HealthResponse
from app.services.ocr import tesseract_available

VERSION = "0.1.0"

app = FastAPI(title="NyayaSimplify API", version=VERSION)

# Expo Web / dev tooling. Native RN apps ignore CORS, so this only matters for the web preview.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(HTTPException)
async def http_error(_: Request, exc: HTTPException):
    """One error shape for the whole API: {"error": {"code": ..., "message": ...}}"""
    detail = exc.detail if isinstance(exc.detail, dict) else {"code": "error", "message": str(exc.detail)}
    return JSONResponse(status_code=exc.status_code, content={"error": detail})


@app.get("/health", response_model=HealthResponse, tags=["meta"])
def health():
    return HealthResponse(
        version=VERSION, ml_mode=settings.ml_mode,
        tesseract_available=tesseract_available(), ocr_lang=settings.tesseract_lang,
    )


def _log_chat_status() -> None:
    # Printed once at import (= uvicorn startup) so a missing key is obvious, not a silent fallback.
    from app.services import chat_service

    provider = chat_service.active_provider()
    if settings.chat_mode != "real":
        msg = "Ask AI: chat_mode=stub (keyword answers only)"
    elif provider:
        msg = f"Ask AI: using {provider} ({settings.chat_model or chat_service.DEFAULT_MODELS[provider]})"
    else:
        msg = ("Ask AI: NO LLM KEY FOUND - set GEMINI_API_KEY or GROQ_API_KEY in backend/.env. "
               "Falling back to keyword answers.")
    print(msg, flush=True)


_log_chat_status()

app.include_router(documents.router)
if settings.enable_dev_endpoints:
    app.include_router(dev.router)
