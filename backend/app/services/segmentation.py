"""
A4 - Clause segmentation (rule-based, no ML - by design, see Master Doc Section 3).

Input : list of page texts from OCR (or one string)
Output: SegmentationResult(segments, warnings, strategy)

Strategy, in order:
  1. NUMBERED  - detect "1." / "1)" / "(1)" / "Clause 1" markers, then VALIDATE that they form a
                 running sequence 1,2,3... (this is what stops "Rs. 10.5" or a nested "1." list inside
                 clause 7 from being mistaken for a new clause).
  2. THAT      - many Indian lease deeds are unnumbered and open each clause with "That ...".
  3. PARAGRAPH - split on blank lines.
  4. NONE      - one blob; the caller is warned.
Every fallback adds a warning so the UI (and your evaluation) knows the split is lower-confidence.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

MIN_SEGMENT_CHARS = 12
MIN_NUMBERED_CLAUSES = 3

# ---- marker patterns: group(1) is the clause number --------------------------------------------
_STYLES: Dict[str, re.Pattern] = {
    "dot": re.compile(r"^\s*(\d{1,2})\s?[.)](?!\d)\s*"),                   # "7." "7)"   (not "7.5")
    "keyword": re.compile(r"^\s*(?:clause|article|section)\s+(\d{1,2})\b\s*[.:)\-–]?\s*", re.I),
    "paren": re.compile(r"^\s*\(\s?(\d{1,2})\s?\)\s*"),                    # "(7)"
    # Bracket-numbered clauses ("[1]") are common in leave-and-license agreements, and low-res/phone-photo
    # OCR frequently corrupts the brackets themselves (seen on a real test document): "[2]" -> "{2}",
    # "[3]" -> "[31" (closing bracket misread as digit "1"), "4]" -> missing opening bracket entirely.
    # These three patterns cover those corruptions without opening up false positives elsewhere, since
    # "]" / "}" essentially never appear in normal clause prose.
    "bracket": re.compile(r"^\s*\[\s?(\d{1,2})\s?\]1?\s*"),               # "[7]" or OCR-mangled "[7]1"
    "brace": re.compile(r"^\s*\{\s?(\d{1,2})\s?\}\s*"),                   # "{7}" (OCR misread of "[7]")
    "bracket_half": re.compile(r"^\s*(\d{1,2})\s?\]\s*"),                   # "7]" (lost opening bracket)
}
# Tie-break order when multiple styles match the SAME line (dot/keyword/paren are the cleanest signals;
# the bracket variants are OCR-recovery patterns, tried only if nothing cleaner matched that line).
_STYLE_PRIORITY = ["dot", "keyword", "paren", "bracket", "brace", "bracket_half"]

_PAGE_NOISE = re.compile(
    r"^\s*(?:[-–—]\s*\d{1,3}\s*[-–—]|page\s+\d{1,3}(?:\s*(?:of|/)\s*\d{1,3})?|\d{1,3}\s*(?:of|/)\s*\d{1,3})\s*$",
    re.I,
)
_CLOSING = re.compile(r"^\s*(?:in\s+witness\s+whereof|witnesses?\s*[:.]?\s*$)", re.I)
_THAT_START = re.compile(r"^\s*That\s+\S", re.I)


@dataclass
class Segment:
    kind: str                  # preamble | clause | closing
    clause_number: Optional[str]
    text: str


@dataclass
class SegmentationResult:
    segments: List[Segment]
    warnings: List[str] = field(default_factory=list)
    strategy: str = "none"


# --------------------------------------------------------------------------- cleaning

def _looks_like_clause_start(line: str) -> bool:
    return any(p.match(line) for p in _STYLES.values())


def _clean_pages_to_lines(pages: List[str]) -> List[str]:
    """Normalise unicode, drop page-number lines, drop headers/footers repeated across pages."""
    norm_pages: List[List[str]] = []
    for p in pages:
        p = unicodedata.normalize("NFKC", p).replace("\r", "").replace("\x0c", "\n").replace("\u00ad", "")
        norm_pages.append([ln.rstrip() for ln in p.split("\n")])

    repeated = set()
    if len(norm_pages) >= 3:
        counts: Counter = Counter()
        for lines in norm_pages:
            counts.update({
                re.sub(r"\d+", "#", ln.strip().lower())
                for ln in lines
                if 4 <= len(ln.strip()) <= 100 and not _looks_like_clause_start(ln)
            })
        repeated = {k for k, v in counts.items() if v > len(norm_pages) / 2}

    out: List[str] = []
    for lines in norm_pages:
        for ln in lines:
            key = re.sub(r"\d+", "#", ln.strip().lower())
            if _PAGE_NOISE.match(ln) or (key in repeated and not _looks_like_clause_start(ln)):
                continue
            out.append(ln)
        out.append("")  # page boundary acts like a soft paragraph break
    return out


def _join(lines: List[str]) -> str:
    """Re-flow hard-wrapped OCR lines into one paragraph; repair 'ten-\\nant' style hyphenation."""
    out: List[str] = []
    for ln in lines:
        ln = ln.strip()
        if not ln:
            continue
        if out and out[-1].endswith("-") and ln[:1].islower():
            out[-1] = out[-1][:-1] + ln
        else:
            out.append(ln)
    return re.sub(r"\s+", " ", " ".join(out)).strip()


# --------------------------------------------------------------------------- numbered strategy

def _candidates(lines: List[str], style: str) -> List[Tuple[int, int, int]]:
    """(line_index, number, marker_end_col) for every line that *looks* like a clause start."""
    pat = _STYLES[style]
    res = []
    for i, ln in enumerate(lines):
        m = pat.match(ln)
        if m:
            res.append((i, int(m.group(1)), m.end()))
    return res


def _longest_valid_chain(cands: List[Tuple[int, int, int]]) -> Tuple[List[Tuple[int, int, int]], int]:
    """Keep only candidates that continue a running 1,2,3.. sequence (tolerating up to 2 OCR-missed numbers)."""
    best: List[Tuple[int, int, int]] = []
    best_gaps = 0
    for first in (1, 2):  # allow OCR to have lost the very first marker
        chain, expected, gaps = [], first, 0
        for cand in cands:
            n = cand[1]
            if n == expected or (chain and expected < n <= expected + 2):
                gaps += n - expected
                chain.append(cand)
                expected = n + 1
        if len(chain) > len(best):
            best, best_gaps = chain, gaps
    return best, best_gaps


def _merged_candidates(lines: List[str]) -> List[Tuple[int, int, int]]:
    """One candidate per line, from whichever style matches first in priority order. Real documents
    can mix marker styles (especially once OCR has corrupted some of them), so instead of picking one
    style for the whole document, we let each line nominate its own best-matching marker, then validate
    the merged set as a single running sequence."""
    out: List[Tuple[int, int, int]] = []
    for i, ln in enumerate(lines):
        for style in _STYLE_PRIORITY:
            m = _STYLES[style].match(ln)
            if m:
                out.append((i, int(m.group(1)), m.end()))
                break
    return out


def _segment_numbered(lines: List[str], warnings: List[str]) -> Optional[List[Segment]]:
    best_chain, best_gaps = _longest_valid_chain(_merged_candidates(lines))
    if len(best_chain) < MIN_NUMBERED_CLAUSES:
        return None

    if best_chain[0][1] != 1:
        warnings.append("Clause 1 marker was not found; the first clause may be merged into the preamble.")
    if best_gaps:
        warnings.append(f"{best_gaps} clause number(s) appear to be missing (OCR may have skipped them).")
    numbers_seen = [c[1] for c in best_chain]
    if len(set(numbers_seen)) != len(numbers_seen):
        warnings.append("A repeated clause number was detected; OCR marker recognition may be unreliable for this scan.")

    segs: List[Segment] = []
    first_idx = best_chain[0][0]
    pre = _join(lines[:first_idx])
    if len(pre) >= MIN_SEGMENT_CHARS:
        segs.append(Segment("preamble", None, pre))

    for k, (idx, num, col) in enumerate(best_chain):
        end = best_chain[k + 1][0] if k + 1 < len(best_chain) else len(lines)
        body = [lines[idx][col:]] + lines[idx + 1:end]
        text = _join(body)
        if len(text) >= MIN_SEGMENT_CHARS:
            segs.append(Segment("clause", str(num), text))
    return segs


# --------------------------------------------------------------------------- fallbacks

def _split_at(lines: List[str], starts: List[int]) -> List[Segment]:
    segs: List[Segment] = []
    pre = _join(lines[: starts[0]])
    if len(pre) >= MIN_SEGMENT_CHARS:
        segs.append(Segment("preamble", None, pre))
    for k, s in enumerate(starts):
        e = starts[k + 1] if k + 1 < len(starts) else len(lines)
        t = _join(lines[s:e])
        if len(t) >= MIN_SEGMENT_CHARS:
            segs.append(Segment("clause", None, t))
    return segs


def _segment_that(lines: List[str]) -> Optional[List[Segment]]:
    starts = [i for i, ln in enumerate(lines) if _THAT_START.match(ln)]
    return _split_at(lines, starts) if len(starts) >= MIN_NUMBERED_CLAUSES else None


def _segment_paragraphs(lines: List[str]) -> Optional[List[Segment]]:
    blocks: List[List[str]] = [[]]
    for ln in lines:
        if ln.strip():
            blocks[-1].append(ln)
        elif blocks[-1]:
            blocks.append([])
    texts: List[str] = []
    for b in blocks:
        t = _join(b)
        if not t:
            continue
        if texts and len(t) < 40:  # tiny fragment -> glue to the previous paragraph
            texts[-1] += " " + t
        else:
            texts.append(t)
    if len(texts) < 2:
        return None
    return [Segment("clause", None, t) for t in texts if len(t) >= MIN_SEGMENT_CHARS]


# --------------------------------------------------------------------------- public API

def segment_pages(pages: List[str]) -> SegmentationResult:
    lines = _clean_pages_to_lines(pages)
    warnings: List[str] = []
    if not any(ln.strip() for ln in lines):
        return SegmentationResult([], ["No readable text was found in the document."], "none")

    # closing / signature block is cut off first so it never gets glued to the last real clause
    closing_seg: Optional[Segment] = None
    for i, ln in enumerate(lines):
        if i >= len(lines) * 0.5 and _CLOSING.match(ln):
            tail = _join(lines[i:])
            if len(tail) >= MIN_SEGMENT_CHARS:
                closing_seg = Segment("closing", None, tail)
            lines = lines[:i]
            break

    segs = _segment_numbered(lines, warnings)
    strategy = "numbered"
    if segs is None:
        segs, strategy = _segment_that(lines), "that"
    if segs is None:
        segs, strategy = _segment_paragraphs(lines), "paragraph"
    if segs is None:
        segs, strategy = [Segment("clause", None, _join(lines))], "none"

    if strategy != "numbered":
        how = {
            "that": 'by "That ..." paragraphs',
            "paragraph": "by paragraphs",
            "none": "as a single block",
        }[strategy]
        warnings.append(
            f"Clause numbering was not detected, so the document was split {how}. "
            "Clause boundaries may be less accurate."
        )

    if closing_seg:
        segs.append(closing_seg)
    return SegmentationResult(segs, warnings, strategy)


def segment_text(text: str) -> SegmentationResult:
    return segment_pages([text])
