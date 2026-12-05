from pathlib import Path
from typing import Literal, Optional

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # backend/.env is found by absolute path, so it loads no matter which folder uvicorn starts from;
    # a .env in the current working directory (if different) still overrides it.
    model_config = SettingsConfigDict(
        env_prefix="NYAYA_", env_file=(_BACKEND_DIR / ".env", ".env"), extra="ignore",
        populate_by_name=True,
    )

    # --- OCR (A3) ---
    tesseract_lang: str = "eng"          # e.g. "eng+guj+hin" once those language packs are installed
    tesseract_cmd: Optional[str] = None  # only needed if tesseract is not on PATH (common on Windows)
    tesseract_psm: int = 4               # 3=auto, 4=single column, 6=uniform block. A/B test on YOUR photos.
    # "auto" (default): run OCR on both the preprocessed and raw image, keep whichever Tesseract
    # itself scores higher confidence - on a decent-quality photo our adaptive threshold/deskew can
    # score 10-25 points WORSE than Tesseract's own binarisation (measured on a real stamped/notarised
    # scan); "on"/"off" force one or the other (e.g. for the /v1/dev/ocr A/B comparison).
    ocr_preprocess: Literal["auto", "on", "off"] = "auto"
    pdf_render_dpi: int = 300
    max_pages: int = 40
    low_ocr_confidence: float = 60.0     # below this, the response carries a "retake the photo" warning

    # --- API ---
    max_upload_mb: int = 15
    enable_dev_endpoints: bool = True    # /v1/dev/ocr and /v1/dev/segment - turn off for the final demo build

    # --- ML wiring (A5-A7) ---
    ml_mode: Literal["stub", "real"] = "stub"
    clause_classifier: Literal["stub", "real"] = "stub"
    clause_model_dir: Optional[str] = None
    risk_classifier: Literal["stub", "real"] = "stub"
    risk_model_dir: Optional[str] = None
    # A6 primary path: Gemini zero/few-shot (see risk_classifier.py's module docstring for why -
    # catches 4/4 risky test clauses the DistilBERT+TF-IDF ensemble missed entirely). Falls back to
    # that local ensemble per-clause if no gemini_api_key is set or the call fails.
    risk_gemini_model: str = "gemini-3.5-flash-lite"
    simplifier: Literal["stub", "real"] = "stub"
    simplifier_model_dir: Optional[str] = None
    simplifier_base_model: str = "google/flan-t5-base"  # frozen base the LoRA adapter sits on
    risk_explainer: Literal["stub", "real"] = "stub"
    risk_explainer_model_dir: Optional[str] = None
    risk_explainer_base_model: str = "google/flan-t5-base"  # separate LoRA adapter, same frozen base

    # --- A9 "Ask AI" document chat (see app/services/chat_service.py) ---
    # "real" = retrieval + hosted LLM; "stub" = keyword-overlap answer, no network.
    # Real mode with no API key for the chosen provider quietly falls back to the stub answer.
    chat_mode: Literal["stub", "real"] = "real"
    # "auto" = use whichever key is set (Gemini first, then Groq)
    chat_provider: Literal["auto", "groq", "gemini"] = "auto"
    # Accepts NYAYA_GROQ_API_KEY or plain GROQ_API_KEY (same name the app's i18n script uses).
    groq_api_key: Optional[str] = Field(
        None, validation_alias=AliasChoices("NYAYA_GROQ_API_KEY", "GROQ_API_KEY"))
    # Accepts NYAYA_GEMINI_API_KEY or plain GEMINI_API_KEY.
    gemini_api_key: Optional[str] = Field(
        None, validation_alias=AliasChoices("NYAYA_GEMINI_API_KEY", "GEMINI_API_KEY"))
    chat_model: Optional[str] = None         # None = provider default (see chat_service.DEFAULT_MODELS)
    chat_temperature: float = 0.2
    chat_gemini_thinking: Optional[str] = "minimal"   # Gemini 3.x thinkingLevel; None = model default (slow)
    chat_timeout_s: float = 20.0
    chat_max_context_chars: int = 14000      # whole agreement goes in if it fits; otherwise BM25 top-k
    chat_top_k: int = 8
    chat_history_turns: int = 6              # previous messages sent to the LLM for follow-up questions
    chat_rate_limit_per_min: int = 20        # per document, protects the API key


settings = Settings()
