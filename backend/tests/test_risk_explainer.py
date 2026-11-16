"""Sanity check for the real A7-extension risk explainer. Skipped automatically if torch/peft or
the adapter folder is missing (mirrors test_simplifier.py)."""
import pytest

pytest.importorskip("torch")
pytest.importorskip("transformers")
pytest.importorskip("peft")

from app.services import risk_explainer  # noqa: E402

try:
    risk_explainer.model_dir()
except FileNotFoundError:
    pytest.skip("risk_explainer adapter folder not present", allow_module_level=True)

CASES = [
    ("The Lessee shall pay to the Lessor a sum of INR 25000/- as security deposit before taking possession.",
     "security_deposit", "safe"),
    ("The Owner may terminate this agreement without notice at any time for any reason.",
     "termination", "risky"),
]


def test_explain_returns_reason_and_consequence():
    reason, consequence = risk_explainer.explain(*CASES[0])
    for text in (reason, consequence):
        assert isinstance(text, str) and text.strip()
    # Different tasks should produce different text, not the same string twice.
    assert reason != consequence


def test_batch_shape_and_risk_level_conditioning_changes_output():
    res = risk_explainer.explain_texts(
        [c[0] for c in CASES], [c[1] for c in CASES], [c[2] for c in CASES],
    )
    assert len(res) == len(CASES)
    assert all(set(r.keys()) == {"risk_reason", "consequence"} for r in res)
    # Same underlying generator call, different clause_type/risk_level conditioning - outputs
    # for the two very different cases shouldn't collapse to identical text.
    assert res[0]["risk_reason"] != res[1]["risk_reason"]
