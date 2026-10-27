"""Last safety net: refuse to send a clause to the API if it still looks like it holds personal data."""
import re

PATTERNS = {
    "aadhaar":        re.compile(r"\b\d{4}\s?\d{4}\s?\d{4}\b"),
    "pan":            re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"),
    "phone":          re.compile(r"(?:\+91[\s-]?)?\b[6-9]\d{9}\b"),
    "email":          re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b"),
    # religion / age leftovers (English + Gujarati), found in GJ-AHMEDABAD-2025-012 preamble
    # "religion: Hindu" is flagged; an already-redacted "[RELIGION]" placeholder is not
    "religion_en":    re.compile(r"\breligion\b(?![\s:\-]*\[)(?=[\s:\-]*\w)", re.I),
    "religion_gu":    re.compile(r"ધર્મ(?![\s:\-]*\[)(?=[\s:\-]*\S)"),
    "age_en":         re.compile(r"\bage[d]?\s*[:\-]?\s*(?:about\s*)?\d{1,3}\b", re.I),
    "age_gu":         re.compile(r"ઉ\.?\s*વ\.?\s*આ\.?\s*[૦-૯0-9]"),
}


def find_pii(text: str) -> list[str]:
    """Return the names of the patterns that matched (empty list = clean)."""
    return [name for name, rx in PATTERNS.items() if rx.search(text or "")]
