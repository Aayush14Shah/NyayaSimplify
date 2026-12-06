"""
Orchestrates S1: bytes -> OCR (A3) -> segmentation (A4) -> classify (A5) -> risk (A6) -> simplify (A7).

This is the ONLY place that knows the order of stages. To plug a real model in later, change the
one call inside the matching block below - nothing else in the app changes.
"""
from __future__ import annotations

import logging
import re
import unicodedata

from app.config import settings
from app.schemas import Clause, DocStatus, DocumentResult, OCRInfo, Stage
from app.services import clause_classifier, pii_redactor, risk_classifier, risk_explainer, simplifier, stubs
from app.services.ocr import OCRUnavailable, UnsupportedFile, extract_text
from app.services.segmentation import segment_pages
from app.store import DocumentStore

log = logging.getLogger("nyaya.pipeline")

# --------------------------------------------------------------------------- text normalisation

# Non-ASCII ranges that are almost certainly OCR noise on an English-language agreement:
#   Devanagari (0900-097F), Gujarati (0A80-0AFF), Arabic (0600-06FF), misc symbols.
_NON_ASCII_NOISE = re.compile(r"[\u0900-\u097F\u0A80-\u0AFF\u0600-\u06FF]+")

# Collapse repeated punctuation left by OCR (e.g. "!!" -> "!", "!," -> ",")
_REPEATED_PUNCT = re.compile(r"([^\w\s])\1+")

# Common OCR substitution pairs for English legal text:
_OCR_FIXES = [
    (re.compile(r"\bshal[!1l]\b", re.I), "shall"),
    (re.compile(r"\blicense[e]?\b", re.I), "licensee"),    # "Licencse" / "Licensce"
    (re.compile(r"\bta\b"), "to"),                          # "ta" misread for "to"
    (re.compile(r"\bba\b"), "be"),                          # "ba" misread for "be"
]


def _normalize_for_classifier(text: str) -> str:
    """Light cleanup applied to raw OCR text before it enters the A5 DistilBERT model.

    Goal: bring production OCR text closer to the clean `normalized_clause` column the
    model was trained on, without mangling the legal content.

    Rules (deliberately conservative):
      1. NFKC normalisation — collapses Unicode compatibility variants (e.g. full-width chars).
      2. Strip non-ASCII noise blocks (Devanagari/Gujarati from rubber-stamp OCR hallucinations).
      3. Collapse hard line-breaks to spaces (OCR wraps every line).
      4. Fix a handful of high-frequency OCR substitution errors found in real test documents.
      5. Collapse repeated punctuation and excess whitespace.
    """
    # 1. Unicode normalise
    text = unicodedata.normalize("NFKC", text)
    # 2. Strip non-ASCII noise (keeps ASCII punctuation, digits, spaces)
    text = _NON_ASCII_NOISE.sub(" ", text)
    # 3. Hard line-breaks → spaces (OCR inserts a newline at every visual line-wrap)
    text = text.replace("\r\n", " ").replace("\n", " ").replace("\r", " ")
    # 4. Common OCR substitutions
    for pat, fix in _OCR_FIXES:
        text = pat.sub(fix, text)
    # 5. Collapse repeated punctuation then excess whitespace
    text = _REPEATED_PUNCT.sub(r"\1", text)
    text = re.sub(r" {2,}", " ", text).strip()
    return text


def run_pipeline(doc_id: str, data: bytes, store: DocumentStore) -> None:
    """Runs in a background thread (FastAPI BackgroundTasks). Must never raise - failures go into the record."""
    try:
        store.update(doc_id, status=DocStatus.processing, stage=Stage.ocr)
        ocr = extract_text(data)

        store.update(doc_id, stage=Stage.segmenting)
        seg = segment_pages(ocr.pages)
        warnings = list(seg.warnings)
        if ocr.confidence is not None and ocr.confidence < settings.low_ocr_confidence:
            warnings.insert(0, "The scan quality is low, so some text may be misread. Retake the photo in good light for better results.")
        # Hard reject extremely poor scans before wasting A5/A6/A7 on garbage text.
        # Threshold 55 is below any usable scan; screen photos typically score 30-50.
        if ocr.confidence is not None and ocr.confidence < 55:
            raise UnsupportedFile(
                f"The photo quality is too low to read this document reliably "
                f"(confidence {ocr.confidence:.0f}%). "
                "Please use Microsoft Lens to scan the document and upload the PDF, "
                "or take a clearer photo with the document flat on a table in good lighting."
            )
        if not seg.segments:
            raise UnsupportedFile("No readable text was found. Try a clearer photo of the agreement.")

        # ids: preamble = 0, real clauses = 1..n (so the app's "Clause 1" is really the first clause), closing = n+1
        n_clauses = sum(1 for s in seg.segments if s.kind == "clause")
        clauses, counter = [], 0
        for s in seg.segments:
            if s.kind == "preamble":
                cid = 0
            elif s.kind == "clause":
                counter += 1
                cid = counter
            else:
                cid = n_clauses + 1
            clauses.append(Clause(clause_id=cid, clause_number=s.clause_number, kind=s.kind, original_clause=s.text))
        operative = [c for c in clauses if c.kind == "clause"]

        # Strip phone/email/Aadhaar/PAN out of clause bodies before anything else sees them - see
        # pii_redactor.py. Applies to original_clause (what gets stored and shown) too, not just
        # the model inputs, and runs ahead of the stub/real split below so it can't be bypassed by
        # either mode.
        for c in operative:
            c.original_clause = pii_redactor.redact(c.original_clause)

        # ---- A5 / A6 / A7: swap stub -> real model wrappers here (keep signatures) ----
        store.update(doc_id, stage=Stage.classifying)
        if settings.clause_classifier == "real":
            # Normalise raw OCR text before feeding DistilBERT: brings production input
            # closer to the clean `normalized_clause` column the model was trained on.
            normalised = [_normalize_for_classifier(c.original_clause) for c in operative]
            labels = clause_classifier.classify_texts(normalised)
            for c, label in zip(operative, labels):
                c.clause_type = label
        else:
            for c in operative:
                c.clause_type = stubs.classify_clause(c.original_clause)

        store.update(doc_id, stage=Stage.assessing_risk)
        if settings.risk_classifier == "real":
            # Reuse the same OCR cleanup applied before A5 (see _normalize_for_classifier above).
            normalised_risk = [_normalize_for_classifier(c.original_clause) for c in operative]
            risk_results = risk_classifier.classify_with_scores(
                normalised_risk, clause_types=[c.clause_type for c in operative])
            risk_levels = [r["label"] for r in risk_results]
            for c, risk_level in zip(operative, risk_levels):
                c.risk_level = risk_level
            if settings.risk_explainer == "real":
                # Conditioned on A5's clause_type and A6's risk_level, which were just set above -
                # see risk_explainer.py's module docstring for why (post-hoc rationalization of
                # whatever label A5/A6 already produced, not independent reasoning).
                #
                # "risky" clauses are excluded from this generator specifically: the training set
                # only has 24-28 risky rows, and inspecting the held-out test predictions showed it
                # collapsing risk_reason/consequence into near-identical text and sometimes losing
                # the risk framing entirely (e.g. calling a risky clause "a standard rule") - see
                # the chat discussion / ml/a7b_risk_explainer's CV+test breakdown. Safe/caution have
                # 10x+ more training rows and held up on manual inspection, so they keep using it.
                clause_types = [c.clause_type or "other" for c in operative]
                gen_idx = [i for i, lvl in enumerate(risk_levels) if lvl != "risky"]
                if gen_idx:
                    gen_clauses = [operative[i] for i in gen_idx]
                    gen_types = [clause_types[i] for i in gen_idx]
                    gen_levels = [risk_levels[i] for i in gen_idx]
                    gen_texts = [normalised_risk[i] for i in gen_idx]
                    explanations = risk_explainer.explain_texts(gen_texts, gen_types, gen_levels)
                    for c, e in zip(gen_clauses, explanations):
                        c.risk_reason, c.consequence = e["risk_reason"], e["consequence"]
                for i, c in enumerate(operative):
                    if risk_levels[i] == "risky":
                        # Gemini already produced risk_reason/consequence in the same call that
                        # flagged this clause risky (see risk_classifier.py) - use those directly
                        # instead of A7b, which is unreliable on this class. Only falls back to the
                        # generic placeholder if Gemini didn't fire for this specific clause (no
                        # API key, or the call failed and the local ensemble decided "risky" instead).
                        reason, consequence = risk_results[i]["risk_reason"], risk_results[i]["consequence"]
                        if reason and consequence:
                            c.risk_reason, c.consequence = reason, consequence
                        else:
                            c.risk_reason = (
                                "This clause was flagged as high risk, but an explanation could not "
                                "be generated right now. Please read the original clause text below "
                                "carefully."
                            )
                            c.consequence = (
                                "Consequence details could not be generated for this clause - review "
                                "the clause text directly or ask a legal professional."
                            )
            else:
                # A6 only predicts risk_level (see risk_classifier.py docstring); risk_reason/consequence
                # free text is not generated yet. Say so honestly instead of showing stubs.assess_risk's
                # "model is still being trained" message, which is wrong now that A6 is live.
                for c in operative:
                    c.risk_reason = "This risk level was predicted automatically; a detailed explanation isn't available yet."
                    c.consequence = "Consequence details aren't generated yet for this clause."
        else:
            for c in operative:
                c.risk_level, c.risk_reason, c.consequence = stubs.assess_risk(c.original_clause, c.clause_type)

        store.update(doc_id, stage=Stage.simplifying)
        if settings.simplifier == "real":
            # Reuse the same OCR cleanup applied before A5/A6 (see _normalize_for_classifier above).
            normalised_simplify = [_normalize_for_classifier(c.original_clause) for c in operative]
            simplified = simplifier.simplify_texts(normalised_simplify)
            for c, s in zip(operative, simplified):
                c.level_teen, c.level_adult, c.level_senior = s["teen"], s["adult"], s["senior"]
        else:
            for c in operative:
                c.level_teen, c.level_adult, c.level_senior = stubs.simplify(c.original_clause)

        log.info("A5 mode=%s labels=%s", settings.clause_classifier, [c.clause_type for c in operative])
        log.info("A6 mode=%s risk_levels=%s", settings.risk_classifier, [c.risk_level for c in operative])
        log.info("A7b (risk_explainer) mode=%s", settings.risk_explainer)
        log.info("A7 mode=%s", settings.simplifier)
        # ---- A9: build the retrieval index here (embeddings + FAISS) ----
        store.update(doc_id, stage=Stage.indexing)

        result = DocumentResult(
            ocr=OCRInfo(method=ocr.method, page_count=len(ocr.pages), confidence=ocr.confidence, lang=ocr.lang),
            clauses=clauses,
            key_terms=stubs.extract_key_terms(operative),
            warnings=warnings,
            ml_mode=settings.ml_mode,
        )
        store.update(doc_id, status=DocStatus.done, stage=Stage.done, result=result)

    except (UnsupportedFile, OCRUnavailable) as e:
        store.update(doc_id, status=DocStatus.failed, error=str(e))
    except Exception:  # noqa: BLE001 - last-resort guard, details go to the server log not the phone
        log.exception("pipeline crashed for %s", doc_id)
        store.update(doc_id, status=DocStatus.failed, error="Something went wrong while processing this document.")