"""Strips personal data (PII) out of a clause's text before it reaches A5/A6/A7, or is stored/
shown as `original_clause` - mirrors ml/A2_labeling/pii_guard.py's categories (aadhaar/PAN/phone/
email), which the dataset enforces for that same `original_clause` field.

A clause's own operative text never legitimately depends on a phone number or email address - that
kind of contact detail belongs in the preamble (parties' names/addresses), which this module does
not touch. When one shows up inside clause body text it's either a stray line a party's copy of the
template left behind, or - as seen on a real multi-page document - a footer/watermark line that got
OCR'd and spliced into a clause because the paragraph break before or after it didn't survive OCR.
Either way it isn't part of the agreement's content and must never reach a model, or be shown to
the user as if it were.
"""
from __future__ import annotations

import re

_PATTERNS = [
    ("[PHONE REDACTED]", re.compile(r"(?:\+?91[\s-]?)?\b[6-9]\d{9}\b")),
    ("[AADHAAR REDACTED]", re.compile(r"\b\d{4}\s?\d{4}\s?\d{4}\b")),
    ("[PAN REDACTED]", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")),
    ("[EMAIL REDACTED]", re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b")),
]


def redact(text: str) -> str:
    for placeholder, pat in _PATTERNS:
        text = pat.sub(placeholder, text)
    return text
