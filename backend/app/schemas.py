"""
THE CONTRACT.

This file is the single source of truth for what the React Native app receives.
Rules of the road:
  * Field names for clause data mirror the dataset columns (Master Doc, Section 11) on purpose,
    so the same mock JSON works for the app, the dataset and the API.
  * Every ML-produced field is Optional. A3+A4 (OCR + segmentation) can ship a valid response
    on their own; A5-A7 fill in the rest later without changing the shape.
  * Only ADD fields after the app starts consuming this. Renaming/removing = breaking change,
    bump the URL prefix (/v1 -> /v2).
"""
from datetime import datetime
from enum import Enum
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

# ---- enums (kept identical to the labels in the dataset prompt template, Section 9.2) ----

ClauseType = Literal[
    "rent_payment", "security_deposit", "termination", "maintenance",
    "penalty_and_damages", "utilities", "subletting_and_assignment",
    "notice_period", "inspection", "alterations_and_fixtures",
    "taxes_and_charges", "dispute_resolution", "lease_term",
    "permitted_use_and_occupancy", "renewal_option", "other",
]
RiskLevel = Literal["safe", "caution", "risky"]
SegmentKind = Literal["preamble", "clause", "closing"]


class DocStatus(str, Enum):
    queued = "queued"
    processing = "processing"
    done = "done"
    failed = "failed"


class Stage(str, Enum):
    """Drives the Processing screen (R5). Order = order the pipeline runs in."""
    uploaded = "uploaded"
    ocr = "ocr"
    segmenting = "segmenting"
    classifying = "classifying"
    assessing_risk = "assessing_risk"
    simplifying = "simplifying"
    indexing = "indexing"
    done = "done"


# ---- result payload ----

class Clause(BaseModel):
    clause_id: int                                   # unique per document: preamble=0, real clauses=1..n, closing=n+1
    clause_number: Optional[str] = None              # the number printed in the agreement ("7"), if any
    kind: SegmentKind = "clause"                     # only kind == "clause" is classified / risk-scored
    original_clause: str

    # filled by A5-A7 (null until those models are wired in)
    clause_type: Optional[ClauseType] = None
    risk_level: Optional[RiskLevel] = None
    risk_reason: Optional[str] = None
    consequence: Optional[str] = None
    level_teen: Optional[str] = None
    level_adult: Optional[str] = None
    level_senior: Optional[str] = None


class KeyTerms(BaseModel):
    """Feeds the stamp-duty + checklist screens (S3 / R8 / R12). All optional; user can type manually."""
    rent_amount: Optional[int] = Field(None, description="Monthly rent in INR")
    deposit_amount: Optional[int] = Field(None, description="Security deposit in INR")
    notice_period_days: Optional[int] = None
    duration_months: Optional[int] = None
    start_date: Optional[str] = Field(None, description="ISO date, YYYY-MM-DD")


class OCRInfo(BaseModel):
    method: Literal["ocr", "pdf_text", "mixed"]
    page_count: int
    confidence: Optional[float] = Field(
        None, description="Mean word confidence 0-100. Null when no OCR was needed (digital PDF)."
    )
    lang: str


class DocumentResult(BaseModel):
    ocr: OCRInfo
    clauses: List[Clause]
    key_terms: KeyTerms = KeyTerms()
    warnings: List[str] = Field(default_factory=list, description="Human-readable, safe to show in the UI")
    ml_mode: Literal["stub", "real"] = Field(
        "stub", description="'stub' = risk/simplification are placeholders. UI should show a dev banner."
    )


# ---- endpoint payloads ----

class DocumentCreated(BaseModel):
    document_id: str
    status: DocStatus
    stage: Stage


class DocumentState(BaseModel):
    document_id: str
    filename: Optional[str] = None
    status: DocStatus
    stage: Stage
    created_at: datetime
    error: Optional[str] = None
    result: Optional[DocumentResult] = None          # present only when status == "done"


ChatLanguage = Literal["en", "hi", "gu"]
ReadingLevel = Literal["teen", "adult", "senior"]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    # all optional so older app builds that only send {question} keep working
    language: ChatLanguage = Field("en", description="Language the answer should be written in")
    history: List[ChatTurn] = Field(default_factory=list, description="Previous turns, oldest first")
    focus_clause_id: Optional[int] = Field(None, description="Clause the user opened the chat from, if any")
    reading_level: Optional[ReadingLevel] = None


class ChatResponse(BaseModel):
    answer: str
    source_clause_ids: List[int] = Field(description="Clauses the answer was grounded in (shown as citations)")
    ml_mode: Literal["stub", "real"] = "stub"
    follow_up_questions: List[str] = Field(default_factory=list, description="Suggested next questions")


class ErrorBody(BaseModel):
    code: str
    message: str


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    version: str
    ml_mode: Literal["stub", "real"]
    tesseract_available: bool
    ocr_lang: str


# ---- dev-only payloads (A3 / A4 in isolation) ----

class DevOCRResponse(BaseModel):
    text: str
    ocr: OCRInfo


class DevSegmentRequest(BaseModel):
    text: str


class DevSegment(BaseModel):
    kind: SegmentKind
    clause_number: Optional[str]
    text: str


class DevSegmentResponse(BaseModel):
    strategy: str
    segments: List[DevSegment]
    warnings: List[str]
