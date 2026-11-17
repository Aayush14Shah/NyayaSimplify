"""Sanity check for the real A7 model. Skipped automatically if torch/peft or the adapter folder is missing."""
import pytest

pytest.importorskip("torch")
pytest.importorskip("transformers")
pytest.importorskip("peft")

from app.services import simplifier  # noqa: E402

try:
    simplifier.model_dir()
except FileNotFoundError:
    pytest.skip("simplifier adapter folder not present", allow_module_level=True)

CASES = [
    "The Lessee has paid 2 months rent as deposit as in amount INR 24000/- and one month rent in advance INR 12000/-.",
    "The Lessee shall pay to the Lessor a sum of INR 25000/- as security deposit before taking possession.",
]


def test_simplify_returns_all_three_levels():
    teen, adult, senior = simplifier.simplify(CASES[0])
    for text in (teen, adult, senior):
        assert isinstance(text, str) and text.strip()
    # The three levels shouldn't all collapse to identical text - that would mean the prefix
    # isn't actually conditioning the output (see a7_train.py's module docstring).
    assert len({teen, adult, senior}) > 1


def test_batch_shape_and_important_figures_preserved():
    res = simplifier.simplify_texts(CASES)
    assert len(res) == len(CASES)
    assert all(set(r.keys()) == {"teen", "adult", "senior"} for r in res)
    # 25000 is the only >=3-digit figure in CASES[1] - a real simplifier should carry it through
    # at least at the adult level (see ml/a7_simplification/a7_train.py's digit_preservation_rate;
    # test set mean for adult was 0.93, matching the gold-label ceiling).
    assert "25000" in res[1]["adult"] or "25,000" in res[1]["adult"]
