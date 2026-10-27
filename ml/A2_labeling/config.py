"""A2 labeling - central settings. Change values here, not inside the scripts."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR.parent / ".env") # ml/.env  ->  GEMINI_API_KEY=...

# ---------- files ----------
DATA_CSV      = BASE_DIR / "data" / "rental_dataset_residential_mapped_split.csv"
RUBRIC_JSON   = BASE_DIR / "rubric.json"
FEWSHOT_JSON  = BASE_DIR / "fewshot_examples.json"
CACHE_JSONL   = BASE_DIR / "cache" / "labels.jsonl"     # every API result lands here first
PILOT_IDS     = BASE_DIR / "cache" / "pilot_ids.json"
EXPORT_DIR    = BASE_DIR / "exports"

# ---------- model ----------
API_KEY = os.getenv("GEMINI_API_KEY")
# Check the current free-tier model names + limits in Google AI Studio before running.
MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
# Extra risk votes are short; a lighter model with a bigger daily quota can be used for them.
VOTE_MODEL = os.getenv("GEMINI_VOTE_MODEL", MODEL)
# Built-in "thinking" costs quota; our own `reasoning` field already gives chain-of-thought.
# 0 = off (works on Flash models). Set to "" in .env to leave the model default.
_tb = os.getenv("GEMINI_THINKING_BUDGET", "0")
THINKING_BUDGET = int(_tb) if _tb.strip() else None

# ---------- versions (bump PROMPT_VERSION whenever prompt_builder.py changes) ----------
PROMPT_VERSION = "p3-lite"

# ---------- sampling ----------
MAIN_TEMPERATURE = 0.0      # main label: consistent
VOTE_TEMPERATURE = 0.7      # extra risk votes: allowed to vary
N_EXTRA_VOTES    = 1        # main + 2 votes = 3 risk opinions per clause

# ---------- rate limiting / retries ----------
REQUESTS_PER_MINUTE = int(os.getenv("GEMINI_RPM", "8"))   # stay under the free-tier RPM
MAX_RETRIES         = 5      # for 429 / 5xx network-type errors
MAX_SCHEMA_RETRIES  = 2      # re-prompts when JSON is malformed / invalid
# Stop cleanly after this many API calls in one run (daily free-tier quota). 0 = no cap.
MAX_CALLS_PER_RUN   = int(os.getenv("GEMINI_MAX_CALLS_PER_RUN", "0"))

# ---------- pilot ----------
PILOT_SIZE = 25
PILOT_SEED = 42
