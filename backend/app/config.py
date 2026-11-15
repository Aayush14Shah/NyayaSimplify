from typing import Literal, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NYAYA_", env_file=".env", extra="ignore")

    # --- OCR (A3) ---
    tesseract_lang: str = "eng"          # e.g. "eng+guj+hin" once those language packs are installed
    tesseract_cmd: Optional[str] = None  # only needed if tesseract is not on PATH (common on Windows)
    tesseract_psm: int = 4               # 3=auto, 4=single column, 6=uniform block. A/B test on YOUR photos.
    ocr_preprocess: bool = True          # OpenCV cleanup. Measure with/without - it does not always help.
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


settings = Settings()
