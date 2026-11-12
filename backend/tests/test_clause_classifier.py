"""Sanity check for the real A5 model. Skipped automatically if torch or the model folder is missing."""
import pytest

pytest.importorskip("torch")
pytest.importorskip("transformers")

from app.services import clause_classifier  # noqa: E402

try:
    clause_classifier.model_dir()
except FileNotFoundError:
    pytest.skip("model folder not present", allow_module_level=True)

# Clauses from the held-out test set that the trained model classified correctly.
CASES = [
    ("House Tax to be paid by LESSEE.", "taxes_and_charges"),
    ("The Lessee shall not make any structural changes inside or outside the premises without taking prior written permission of the Lessor.", "alterations_and_fixtures"),
    ("The terms of the lease agreement shall be of Eleven month(11) commencing from 01-07-2023 to 30-06-2024.", "lease_term"),
    ("The Tenant shall not be entitled to sub-let the premises to any other person except with the written consent of the Owner previously obtained.", "subletting_and_assignment"),
]


@pytest.mark.parametrize("text,expected", CASES)
def test_known_clauses(text, expected):
    assert clause_classifier.classify_clause(text) == expected


def test_batch_shape_and_valid_labels():
    res = clause_classifier.classify_with_scores([c[0] for c in CASES])
    assert len(res) == len(CASES)
    assert all(0.0 < r["confidence"] <= 1.0 and len(r["top3"]) == 3 for r in res)
