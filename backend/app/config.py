from typing import Literal, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NYAYA_", env_file=".env", extra="ignore")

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
    simplifier: Literal["stub", "real"] = "stub"
    simplifier_model_dir: Optional[str] = None
    simplifier_base_model: str = "google/flan-t5-base"  # frozen base the LoRA adapter sits on
    risk_explainer: Literal["stub", "real"] = "stub"
    risk_explainer_model_dir: Optional[str] = None
    risk_explainer_base_model: str = "google/flan-t5-base"  # separate LoRA adapter, same frozen base


settings = Settings()
