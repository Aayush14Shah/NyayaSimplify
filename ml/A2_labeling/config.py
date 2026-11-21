"""A2 labeling pipeline config: paths, prompt/model settings, Gemini API pacing.

Fixing a real bug: this file previously contained an accidental copy of an early
backend/app/config.py (OCR/ML-wiring pydantic Settings) - completely unrelated to this module,
missing every attribute gemini_client.py/prompt_builder.py/run_labeling.py actually import
(API_KEY, DATA_CSV, RUBRIC_JSON, MODEL, ...). That meant run_labeling.py couldn't run at all on
a fresh clone. Paths/prompt_version/models/temperatures below are recovered from what's already
committed and reproducible, not guessed: cache/labels.jsonl (896 real call records - model,
temperature, prompt_version per call), cache/pilot_ids.json (25 ids), and
data/rental_dataset_residential_mapped_split.csv (the actual input the cache was built from).
"""
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR.parent / ".env")  # ml/.env: GEMINI_API_KEY, GEMINI_MODEL, GEMINI_RPM, ...

# --- paths ---
DATA_CSV = BASE_DIR / "data" / "rental_dataset_residential_mapped_split.csv"
EXPORT_DIR = BASE_DIR / "exports"
CACHE_JSONL = BASE_DIR / "cache" / "labels.jsonl"
PILOT_IDS = BASE_DIR / "cache" / "pilot_ids.json"
RUBRIC_JSON = BASE_DIR / "rubric.json"
FEWSHOT_JSON = BASE_DIR / "fewshot_examples.json"

# --- prompt/labeling run identity - bump PROMPT_VERSION in prompt_builder.py's docstring sense
#     whenever the prompt wording changes, so cached labels from an old wording aren't reused ---
PROMPT_VERSION = "p3-lite"
PILOT_SIZE = 25
PILOT_SEED = 42  # only used the first time cache/pilot_ids.json is generated; it already exists

# --- self-consistency voting: 1 main label + N_EXTRA_VOTES extra votes at higher temperature,
#     reconciled into risk_votes/vote_agreement by merge_and_report.py ---
N_EXTRA_VOTES = 1
MAIN_TEMPERATURE = 0.0
VOTE_TEMPERATURE = 0.7

# --- Gemini models/API ---
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
VOTE_MODEL = os.environ.get("GEMINI_VOTE_MODEL", MODEL)
API_KEY = os.environ.get("GEMINI_API_KEY")
REQUESTS_PER_MINUTE = int(os.environ.get("GEMINI_RPM", "12"))
_thinking = os.environ.get("GEMINI_THINKING_BUDGET")
THINKING_BUDGET: Optional[int] = int(_thinking) if _thinking not in (None, "") else None

# --- retries ---
MAX_SCHEMA_RETRIES = 2   # re-prompt on a response that fails MainLabel/RiskVote validation
MAX_RETRIES = 5          # network/429/5xx retries with exponential backoff, in gemini_client.py
MAX_CALLS_PER_RUN = 0    # 0/None = unlimited; set a cap to checkpoint spend on a long --full run
