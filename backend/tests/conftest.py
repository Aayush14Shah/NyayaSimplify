import io
from pathlib import Path

try:
    import pymupdf as fitz
except ImportError:
    import fitz
import pytest
from fastapi.testclient import TestClient

from app.main import app

FIXTURE = Path(__file__).parent.parent / "sample_texts" / "synthetic_agreement.txt"


@pytest.fixture(scope="session")
def client():
    return TestClient(app)


@pytest.fixture(scope="session")
def agreement_text() -> str:
    return FIXTURE.read_text()


@pytest.fixture(scope="session")
def digital_pdf(agreement_text) -> bytes:
    """A PDF with a real text layer (the fast path: no OCR needed)."""
    doc = fitz.open()
    for chunk in (agreement_text[:1500], agreement_text[1500:]):
        page = doc.new_page()
        page.insert_textbox(fitz.Rect(40, 40, 555, 800), chunk, fontsize=10)
    return doc.tobytes()


@pytest.fixture(autouse=True)
def _offline_chat(monkeypatch):
    """Never hit Groq/Gemini from the test suite, even if a real key is in backend/.env.
    Tests that exercise the LLM path patch chat_service.call_llm and re-enable real mode themselves."""
    from app.config import settings
    monkeypatch.setattr(settings, "chat_mode", "stub")
    monkeypatch.setattr(settings, "gemini_api_key", None)
    monkeypatch.setattr(settings, "groq_api_key", None)
