"""
Stand-ins for A5 (clause classifier), A6 (risk classifier), A7 (simplifier) and A9 (retrieval Q&A).

Purpose: let the whole pipeline + the React app run end-to-end TODAY. Each stub has the exact signature
the real model wrapper will have, so replacing it later is a one-file change (see pipeline.py).

NEVER let stub output look real in a demo: DocumentResult.ml_mode == "stub" is how the UI knows.
The keyword classifier below is also a legitimate *baseline* to report against DistilBERT in A10.
"""
from __future__ import annotations

import re
from typing import List, Optional, Tuple

from app.schemas import Clause, KeyTerms

_KEYWORDS = [
    ("security_deposit", r"\b(security|deposit|refundable)\b"),
    ("termination", r"\b(terminat|vacate|evict|determin)\w*"),
    ("notice_period", r"\bnotice\b"),
    ("rent_payment", r"\b(rent|monthly|per month|payable)\b"),
    ("penalty_and_damages", r"\b(penalt|fine|interest|late fee|damages)\b"),
    ("utilities", r"\b(electricity|water|gas|utilit|maintenance charges|bills?)\b"),
    ("subletting_and_assignment", r"\b(sublet|sub-let|assign|transfer)\w*"),
    ("inspection", r"\b(inspect|visit|enter)\w*"),
    ("alterations_and_fixtures", r"\b(alter|modif|structural|addition)\w*"),
    ("taxes_and_charges", r"\b(tax|stamp duty|registration charges)\b"),
    ("dispute_resolution", r"\b(arbitrat|jurisdiction|court|dispute)\w*"),
    ("maintenance", r"\b(repair|maintain|maintenance|upkeep)\w*"),
]


def classify_clause(text: str) -> str:
    low = text.lower()
    for label, pat in _KEYWORDS:
        if re.search(pat, low):
            return label
    return "other"


def assess_risk(text: str, clause_type: str) -> Tuple[str, str, str]:
    return (
        "caution",
        "Risk assessment not available yet — the risk model (A6) is still being trained.",
        "Consequence details will appear once the risk model is connected.",
    )


def simplify(text: str) -> Tuple[str, str, str]:
    # Return None so the React app falls back to showing original_clause via null-coalescing.
    # Do NOT return the original text with a [STUB] prefix — that makes raw OCR garbage appear
    # in the UI as if it were a real simplified output.
    return None, None, None  # type: ignore[return-value]


_AMOUNT = re.compile(r"(?:rs\.?|inr|\u20b9)\s*([\d,]{3,10})", re.I)
_NOTICE = [
    re.compile(r"notice\s+period\s+of\s+(\d{1,3})\s*(?:\(\d+\)\s*)?days", re.I),
    re.compile(r"(\d{1,3})\s*(?:\(\d+\)\s*)?days'?\s*(?:prior\s+|written\s+)?notice", re.I),
]
_DURATION = re.compile(r"(?:period|term|tenure)\s+of\s+(\d{1,3})\s*(?:\(\d+\)\s*)?months", re.I)


def _first_amount(clauses: List[Clause], keywords: tuple, exclude: Optional[str] = None) -> Optional[int]:
    for c in clauses:
        low = c.original_clause.lower()
        if any(kw in low for kw in keywords) and not (exclude and exclude in low):
            m = _AMOUNT.search(c.original_clause)
            if m:
                return int(m.group(1).replace(",", ""))
    return None


def extract_key_terms(clauses: List[Clause]) -> KeyTerms:
    """Tiny regex extractor so the checklist / stamp-duty screens have *something* to bind to.
    Deliberately conservative: returns None rather than guessing. The real version (S3) should reuse
    A5's clause_type so it only looks inside rent_payment / security_deposit / notice clauses."""
    full = " ".join(c.original_clause for c in clauses)
    notice = next((m for p in _NOTICE if (m := p.search(full))), None)
    months = _DURATION.search(full)
    return KeyTerms(
        # "licensee fee" / "license fee" is the standard rent-equivalent term in leave-and-license
        # agreements (common in Maharashtra/Gujarat) - a real gap found testing against a real document.
        rent_amount=_first_amount(clauses, ("rent", "licensee fee", "license fee"), exclude="deposit"),
        deposit_amount=_first_amount(clauses, ("deposit",)),
        notice_period_days=int(notice.group(1)) if notice else None,
        duration_months=int(months.group(1)) if months else None,
    )


def answer_question(question: str, clauses: List[Clause]) -> Tuple[str, List[int]]:
    """Keyword-overlap 'retrieval'. Replaced by sentence-transformers + FAISS + BM25 in A9."""
    q = set(re.findall(r"[a-z]{3,}", question.lower()))
    scored = []
    for c in clauses:
        if c.kind != "clause":
            continue
        overlap = len(q & set(re.findall(r"[a-z]{3,}", c.original_clause.lower())))
        if overlap:
            scored.append((overlap, c))
    if not scored:
        return "[STUB] I could not find a clause in this document that relates to that question.", []
    scored.sort(key=lambda t: -t[0])
    top = scored[0][1]
    return f"[STUB] The closest clause is #{top.clause_number or top.clause_id}: {top.original_clause}", [top.clause_id]
