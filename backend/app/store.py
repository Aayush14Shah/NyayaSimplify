"""In-memory document store. Fine for demo scale; swap for SQLite/Postgres later (same 3 methods).
NOTE: everything is lost on server restart - the History screen (R10) will need persistence eventually."""
from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Dict, Optional

from app.schemas import DocStatus, DocumentResult, DocumentState, Stage


@dataclass
class Record:
    document_id: str
    filename: Optional[str]
    status: DocStatus = DocStatus.queued
    stage: Stage = Stage.uploaded
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    error: Optional[str] = None
    result: Optional[DocumentResult] = None

    def to_state(self) -> DocumentState:
        return DocumentState(**self.__dict__)


class DocumentStore:
    def __init__(self) -> None:
        self._docs: Dict[str, Record] = {}
        self._lock = threading.Lock()

    def create(self, filename: Optional[str]) -> Record:
        rec = Record(document_id=uuid.uuid4().hex[:12], filename=filename)
        with self._lock:
            self._docs[rec.document_id] = rec
        return rec

    def get(self, document_id: str) -> Optional[Record]:
        with self._lock:
            return self._docs.get(document_id)

    def update(self, document_id: str, **fields) -> None:
        with self._lock:
            rec = self._docs[document_id]
            for k, v in fields.items():
                setattr(rec, k, v)


store = DocumentStore()
