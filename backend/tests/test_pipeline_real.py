"""End-to-end sanity check with every ML stage (A5/A6/A7/A7b) set to real, not just each service
tested in isolation (test_clause_classifier.py etc.) or the API tested in stub mode
(test_api.py::test_full_flow_digital_pdf). Skipped automatically if torch/transformers/peft or any
of the four model folders is missing - same guard each of those per-service test files already use.
"""
import pytest

pytest.importorskip("torch")
pytest.importorskip("transformers")
pytest.importorskip("peft")

from app.config import settings  # noqa: E402
from app.services import clause_classifier, risk_classifier, risk_explainer, simplifier  # noqa: E402

for _svc in (clause_classifier, risk_classifier, simplifier, risk_explainer):
    try:
        _svc.model_dir()
    except FileNotFoundError:
        pytest.skip(f"{_svc.__name__} model folder not present", allow_module_level=True)

from tests.test_api import _wait_done  # noqa: E402


def test_full_flow_all_real(client, digital_pdf, monkeypatch):
    # No gemini/groq key -> risk_classifier transparently falls back to its local ensemble
    # (see risk_classifier.py's module docstring) - still a real, non-stub prediction path.
    for key in ("ml_mode", "clause_classifier", "risk_classifier", "simplifier", "risk_explainer"):
        monkeypatch.setattr(settings, key, "real")
    monkeypatch.setattr(settings, "gemini_api_key", None)
    monkeypatch.setattr(settings, "groq_api_key", None)

    r = client.post("/v1/documents", files={"file": ("agreement.pdf", digital_pdf, "application/pdf")})
    assert r.status_code == 202
    state = _wait_done(client, r.json()["document_id"], timeout=120)

    assert state.status == "done", state.error
    res = state.result
    assert res.ml_mode == "real"
    real_clauses = [c for c in res.clauses if c.kind == "clause"]
    assert real_clauses

    for c in real_clauses:
        assert c.clause_type is not None
        assert c.risk_level in ("safe", "caution", "risky")
        assert c.level_teen and c.level_adult and c.level_senior

    risky = [c for c in real_clauses if c.risk_level == "risky"]
    if risky:
        assert any(c.risk_reason for c in risky)
