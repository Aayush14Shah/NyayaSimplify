"""
Orchestrates S1: bytes -> OCR (A3) -> segmentation (A4) -> classify (A5) -> risk (A6) -> simplify (A7).

This is the ONLY place that knows the order of stages. To plug a real model in later, change the
one call inside the matching block below - nothing else in the app changes.
"""
from __future__ import annotations

import logging

from app.config import settings
from app.schemas import Clause, DocStatus, DocumentResult, OCRInfo, Stage
from app.services import clause_classifier, stubs
from app.services.ocr import OCRUnavailable, UnsupportedFile, extract_text
from app.services.segmentation import segment_pages
from app.store import DocumentStore

log = logging.getLogger("nyaya.pipeline")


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

        # ---- A5 / A6 / A7: swap stub -> real model wrappers here (keep signatures) ----
        store.update(doc_id, stage=Stage.classifying)
        if settings.clause_classifier == "real":
            labels = clause_classifier.classify_texts([c.original_clause for c in operative])
            for c, label in zip(operative, labels):
                c.clause_type = label
        else:
            for c in operative:
                c.clause_type = stubs.classify_clause(c.original_clause)

        store.update(doc_id, stage=Stage.assessing_risk)
        for c in operative:
            c.risk_level, c.risk_reason, c.consequence = stubs.assess_risk(c.original_clause, c.clause_type)

        store.update(doc_id, stage=Stage.simplifying)
        for c in operative:
            c.level_teen, c.level_adult, c.level_senior = stubs.simplify(c.original_clause)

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