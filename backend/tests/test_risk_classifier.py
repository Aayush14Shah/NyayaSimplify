"""Sanity check for the real A6 model. Skipped automatically if torch or the model folder is missing."""
import pytest

pytest.importorskip("torch")
pytest.importorskip("transformers")

from app.services import risk_classifier  # noqa: E402

try:
    risk_classifier.model_dir()
except FileNotFoundError:
    pytest.skip("model folder not present", allow_module_level=True)

# Clauses from the held-out test set that the OR-ensemble (baseline + DistilBERT, see
# risk_classifier.py's module docstring) classified correctly - one per class, including the
# one "risky" row the ensemble catches via the baseline when DistilBERT alone calls it "safe".
CASES: list[tuple[str, str]] = [
    (
        "This Lease Agreement made on 19-06-2023 Between [LESSOR_NAME], residing at [LESSOR_ADDRESS] "
        "(AADHAR NO - [REDACTED], Contact no [REDACTED]) (LESSOR) AND [LESSEE_NAMES] (AADHAR/contact "
        "details redacted) (LESSEE). Whereas the Lessor is absolute owner of [PROPERTY_ADDRESS], "
        "Vadodara, Gujarat. Whereas lessee has approached for use as resident of the lessee for the "
        "whole premises.",
        "safe",
    ),
    (
        "Major repairs, if warranted will be carried out by the lesser as his consent, upon being "
        "notified by the lessee.",
        "caution",
    ),
    (
        "14. That the RENTER shall not be responsible on any account what so ever if at any time any "
        "damage or loss, partly or fully, is caused to the belongings of the RENTEE due to "
        "leakage/damage of sanitary/water pipes installed in the said premise or due to any reason "
        "whatsoever.",
        "risky",
    ),
]


@pytest.mark.parametrize("text,expected", CASES)
def test_known_clauses(text, expected):
    assert risk_classifier.assess_risk_level(text) == expected


def test_batch_shape_and_valid_labels():
    sample = [
        "The Lessee shall pay the monthly rent of Rs. 15,000 on or before the 5th day of every month.",
        "The Licensor may terminate this agreement at any time without notice and without refunding the deposit.",
    ]
    res = risk_classifier.classify_with_scores(sample)
    assert len(res) == len(sample)
    assert all(0.0 < r["confidence"] <= 1.0 and len(r["top3"]) == 3 for r in res)
    assert all(r["label"] in {"safe", "caution", "risky"} for r in res)
