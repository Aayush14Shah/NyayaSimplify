import time

from app.config import settings
from app.schemas import DocumentState


def _wait_done(client, doc_id, timeout=30):
    end = time.time() + timeout
    while time.time() < end:
        r = client.get(f"/v1/documents/{doc_id}")
        assert r.status_code == 200
        state = DocumentState(**r.json())  # response must validate against the contract
        if state.status in ("done", "failed"):
            return state
        time.sleep(0.2)
    raise AssertionError("pipeline did not finish")


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_key_terms_recognises_licensee_fee_as_rent():
    from app.schemas import Clause
    from app.services.stubs import extract_key_terms
    clauses = [Clause(clause_id=1, clause_number="1", kind="clause",
                       original_clause="Licensee shall pay licensee fee of Rs. 11700/- per month.")]
    kt = extract_key_terms(clauses)
    assert kt.rent_amount == 11700


def test_full_flow_digital_pdf(client, digital_pdf, monkeypatch):
    # This test exercises the stub pipeline wiring, not real model behavior/latency - pin every
    # stage to stub so it doesn't depend on (or get stuck loading) whatever real models the
    # developer's local .env points at. ml_mode alone only drove the UI "dev banner" flag; the
    # other four flags are what actually choose which code path (and how long it takes) to run.
    for key in ("ml_mode", "clause_classifier", "risk_classifier", "simplifier", "risk_explainer"):
        monkeypatch.setattr(settings, key, "stub")
    r = client.post("/v1/documents", files={"file": ("agreement.pdf", digital_pdf, "application/pdf")})
    assert r.status_code == 202
    state = _wait_done(client, r.json()["document_id"])

    assert state.status == "done", state.error
    res = state.result
    assert res.ocr.method == "pdf_text" and res.ocr.page_count == 2
    kinds = [c.kind for c in res.clauses]
    assert kinds[0] == "preamble" and kinds[-1] == "closing"
    assert sum(k == "clause" for k in kinds) == 9
    assert [c.clause_id for c in res.clauses if c.kind == "clause"] == list(range(1, 10))
    assert res.clauses[0].clause_id == 0
    assert res.ml_mode == "stub"
    # only real clauses are classified, preamble/closing stay untouched
    assert res.clauses[0].clause_type is None
    assert all(c.clause_type for c in res.clauses if c.kind == "clause")
    # key-term extraction basics for the checklist screens
    assert res.key_terms.rent_amount == 25000 and res.key_terms.deposit_amount == 75000
    assert res.key_terms.notice_period_days == 7


def test_chat_stub_is_grounded(client, digital_pdf):
    doc_id = client.post("/v1/documents", files={"file": ("a.pdf", digital_pdf, "application/pdf")}).json()["document_id"]
    _wait_done(client, doc_id)
    r = client.post(f"/v1/documents/{doc_id}/chat", json={"question": "Can the owner terminate with notice?"})
    assert r.status_code == 200 and r.json()["source_clause_ids"]


def test_error_shape_and_validation(client):
    r = client.get("/v1/documents/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"

    r = client.post("/v1/documents", files={"file": ("x.txt", b"hello", "text/plain")})
    assert r.status_code == 415 and r.json()["error"]["code"] == "unsupported_type"

    r = client.post("/v1/documents", files={"file": ("x.jpg", b"", "image/jpeg")})
    assert r.status_code == 400


def test_garbage_image_fails_gracefully(client):
    r = client.post("/v1/documents", files={"file": ("x.jpg", b"not really an image", "image/jpeg")})
    state = _wait_done(client, r.json()["document_id"])
    assert state.status == "failed" and state.error


def test_chat_before_ready_or_unknown_doc(client):
    assert client.post("/v1/documents/zzz/chat", json={"question": "hello there"}).status_code == 404


def test_dev_segment_endpoint(client, agreement_text):
    r = client.post("/v1/dev/segment", json={"text": agreement_text})
    assert r.status_code == 200 and r.json()["strategy"] == "numbered"
