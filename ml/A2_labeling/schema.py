"""Pydantic models = the exact contract every Gemini answer must satisfy."""
from enum import Enum
from typing import Optional
from pydantic import BaseModel, field_validator, model_validator


class ClauseType(str, Enum):
    rent_payment = "rent_payment"
    security_deposit = "security_deposit"
    maintenance = "maintenance"
    utilities = "utilities"
    termination = "termination"
    notice_period = "notice_period"
    subletting_and_assignment = "subletting_and_assignment"
    inspection = "inspection"
    alterations_and_fixtures = "alterations_and_fixtures"
    taxes_and_charges = "taxes_and_charges"
    dispute_resolution = "dispute_resolution"
    penalty_and_damages = "penalty_and_damages"
    lease_term = "lease_term"
    permitted_use_and_occupancy = "permitted_use_and_occupancy"
    renewal_option = "renewal_option"
    other = "other"


class RiskLevel(str, Enum):
    safe = "safe"
    caution = "caution"
    risky = "risky"


class Confidence(str, Enum):
    high = "high"
    medium = "medium"
    low = "low"


def _not_blank(v: str) -> str:
    if not v or not v.strip():
        raise ValueError("must not be empty")
    return v.strip()


class MainLabel(BaseModel):
    """Full label for one clause. Field order = the order Gemini must write them."""
    normalized_clause: Optional[str] = None   # only for non-English clauses
    reasoning: str
    risk_level: RiskLevel
    risk_reason: str
    consequence: str
    level_teen: str
    level_adult: str
    level_senior: str
    llm_clause_type: ClauseType
    ambiguity_flag: bool
    confidence: Confidence

    _txt = field_validator("reasoning", "risk_reason", "consequence",
                           "level_teen", "level_adult", "level_senior")(_not_blank)


class RiskVote(BaseModel):
    """Short answer used for the extra self-consistency votes."""
    reasoning: str
    risk_level: RiskLevel
    _txt = field_validator("reasoning")(_not_blank)


def check_translation(label: MainLabel, language: str) -> MainLabel:
    """Non-English clause => an English translation is mandatory."""
    if language.strip().lower() != "english":
        if not label.normalized_clause or not label.normalized_clause.strip():
            raise ValueError("normalized_clause (English translation) missing for non-English clause")
    return label


def reasoning_came_first(raw_obj: dict) -> bool:
    """Chain-of-thought only helps if `reasoning` was written BEFORE `risk_level`."""
    keys = list(raw_obj.keys())
    return ("reasoning" in keys and "risk_level" in keys
            and keys.index("reasoning") < keys.index("risk_level"))
