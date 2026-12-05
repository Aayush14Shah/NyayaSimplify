"""Post-generation safety net for A7's simplifier output (teen/adult/senior text).

Abstractive generation on ~450 unique training clauses doesn't reliably preserve facts it
isn't directly copying - that's the root cause behind three failure modes seen on the real
test document: digit hallucination (a correctly-OCR'd "27000" coming out as "27,700"),
role-reversal (an obligation attached to the wrong party), and invented dates (a deadline
that isn't anywhere in the source clause). This module is a deterministic, non-ML repair
pass applied AFTER generation, in `simplifier.simplify_texts()`.

Each check is deliberately conservative: it only acts when there's a SINGLE unambiguous
correction available, and leaves the text alone otherwise. Guessing which of several
possible facts is "the right one" would just trade one wrong-looking output for a
different wrong one - see each function's docstring for exactly when it declines.
"""
from __future__ import annotations

import re
from typing import Optional

_THOUSANDS_SEP = re.compile(r"(?<=\d),(?=\d{3}\b)")


def _strip_sep(text: str) -> str:
    """"24,000" -> "24000" so a reformatted number isn't mistaken for a changed one.
    Mirrors ml/a7_simplification/a7_train.py's digit_preservation_rate helper."""
    return _THOUSANDS_SEP.sub("", text)


_NUM = re.compile(r"\d[\d,]*\d|\d")


def repair_digit_hallucination(original: str, generated: str, min_digits: int = 3) -> str:
    """If `generated` introduces exactly one >= min_digits-digit number that isn't anywhere
    in `original`, AND `original` has exactly one such number that's missing from `generated`,
    treat it as the same figure corrupted during generation and substitute the real one back.

    Declines (returns `generated` unchanged) for anything less clear-cut than that exact 1:1
    case - with two or more mismatched numbers on either side there's no way to know which
    maps to which without guessing, and a wrong guess is worse than leaving the number as-is.
    """
    orig_nums = {n for n in re.findall(r"\d+", _strip_sep(original)) if len(n) >= min_digits}
    gen_matches = [m for m in _NUM.finditer(generated)
                   if len(re.sub(r"\D", "", m.group())) >= min_digits]
    gen_nums = {re.sub(r"\D", "", m.group()) for m in gen_matches}

    missing = orig_nums - gen_nums  # mentioned in the source, absent from the generated text
    extra = gen_nums - orig_nums    # appears in the generated text, not in the source

    if len(missing) == 1 and len(extra) == 1:
        bad_num, good_num = extra.pop(), missing.pop()
        formatted = f"{int(good_num):,}" if "," in generated else good_num
        for m in gen_matches:
            if re.sub(r"\D", "", m.group()) == bad_num:
                generated = generated.replace(m.group(), formatted, 1)
                break
    return generated


_MONTHS = (r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|"
           r"aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)")
_DATE = re.compile(
    rf"\b(?:\d{{1,2}}(?:st|nd|rd|th)?\s+day\s+of\s+{_MONTHS}(?:,?\s+\d{{2,4}})?"
    rf"|\d{{1,2}}(?:st|nd|rd|th)?\s+{_MONTHS}(?:\s+\d{{2,4}})?"
    rf"|{_MONTHS}\s+\d{{1,2}}(?:st|nd|rd|th)?(?:,?\s+\d{{2,4}})?"
    rf"|\d{{1,2}}[/-]\d{{1,2}}[/-]\d{{2,4}})\b",
    re.I,
)


def strip_invented_dates(original: str, generated: str) -> str:
    """If `generated` mentions a calendar date that doesn't appear anywhere in `original`,
    the model invented it from nothing (the source clause never names a date at all) - drop
    that phrase rather than show a fabricated deadline.

    Only acts when `original` has NO date-like token at all. If the source already has a
    date, telling "the model just reworded it" apart from "the model changed it" isn't
    reliable from regex alone, so we leave it rather than guess (same reasoning as the digit
    guard above). `_DATE` also matches the "Nth day of Month, Year" legal phrasing, not just
    "Month Nth" / "Nth Month" - without that, every clause using that phrasing looks
    date-free to a naive pattern and trips a false positive here.
    """
    if _DATE.search(original):
        return generated
    match = _DATE.search(generated)
    if not match:
        return generated

    start, end = match.span()
    frag_start = max((generated.rfind(d, 0, start) for d in ".,;"), default=-1) + 1
    frag_end_candidates = [c for c in (generated.find(d, end) for d in ".,;") if c != -1]
    frag_end = min(frag_end_candidates) if frag_end_candidates else len(generated)

    cleaned = generated[:frag_start] + generated[frag_end:]
    cleaned = re.sub(r"\b(?:and|or|but)\s*$", "", cleaned.strip()).strip()
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    cleaned = re.sub(r"\s+([.,;])", r"\1", cleaned)
    return cleaned if cleaned else generated


_LANDLORD = r"(?:landlord|owner|lessor|licensor)"
_TENANT = r"(?:tenant|lessee|licensee|renter|occupant)"
# "deposit" and "return" are deliberately excluded even though they can be obligation verbs
# ("shall deposit", "shall return") - in this domain they're far more often bare nouns
# ("security deposit", "return of possession"), and a noun doesn't reliably sit next to its
# clause's real subject the way a verb does. Keeping them caused a real false positive: in
# "...pay to the Lessor a sum... as security deposit...", "deposit" sits right after
# "Lessor" (the indirect object), making the OTHER party look like deposit's "subject".
_OBLIGATION_VERBS = ("pay", "bear", "refund", "vacate", "terminate", "maintain",
                     "repair", "forfeit", "deduct")
_ROLE_SWAP_FALLBACK = (
    "This clause describes an obligation between the landlord and the tenant - please check "
    "the original wording below for exactly who is responsible."
)


def _nearest_role_before(text: str, pos: int, window: int = 60) -> Optional[str]:
    """Which party-side a verb at `pos` most likely attaches to, looking only at the
    `window` characters right before it. Returns None (ambiguous) if both sides, or
    neither, show up in that window - we only want the clear-cut case."""
    window_text = text[max(0, pos - window):pos]
    has_landlord = re.search(_LANDLORD, window_text, re.I) is not None
    has_tenant = re.search(_TENANT, window_text, re.I) is not None
    if has_landlord and not has_tenant:
        return "landlord"
    if has_tenant and not has_landlord:
        return "tenant"
    return None


def guard_role_reversal(original: str, generated: str) -> str:
    """Flags the case where generation attaches an obligation to the wrong party - e.g.
    "the tenant must pay the deposit" coming out as "the owner must pay the deposit".

    Only acts when the SAME obligation verb occurs exactly once in both `original` and
    `generated`, and the party-role immediately before it is unambiguous (landlord-side XOR
    tenant-side, per `_nearest_role_before`) on both sides. Clauses mentioning both parties
    near the verb, or the verb more than once, are left alone - too ambiguous to judge from
    regex proximity alone.

    Unlike the digit/date repairs, a detected swap here isn't corrected in place: there's no
    reliable way to know which exact word to substitute back without risking a different
    wrong guess, so the whole output is replaced with a short, factually-neutral sentence
    instead - the same "don't guess when guessing risks showing a confidently wrong fact"
    call made for the A7b risky-class fallback.
    """
    for verb in _OBLIGATION_VERBS:
        v_pat = re.compile(rf"\b{verb}\w*\b", re.I)
        orig_hits = list(v_pat.finditer(original))
        gen_hits = list(v_pat.finditer(generated))
        if len(orig_hits) != 1 or len(gen_hits) != 1:
            continue
        orig_role = _nearest_role_before(original, orig_hits[0].start())
        gen_role = _nearest_role_before(generated, gen_hits[0].start())
        if orig_role and gen_role and orig_role != gen_role:
            return _ROLE_SWAP_FALLBACK
    return generated


def repair(original: str, generated: str) -> str:
    """Runs all three checks in order. Each is independent and may leave `generated`
    unchanged - see the individual functions for exactly when they decline to act."""
    generated = repair_digit_hallucination(original, generated)
    generated = strip_invented_dates(original, generated)
    generated = guard_role_reversal(original, generated)
    return generated
