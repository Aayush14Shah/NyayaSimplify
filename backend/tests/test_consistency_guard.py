"""Unit tests for the A7 post-generation safety net (consistency_guard.py).

The digit-hallucination case is the exact real failure found in
ml/a7_simplification/a7_outputs/test_predictions.csv (clause GJ-VADODARA-2019-019_c3):
source says "Rs. 26000/-", the model generated "266,000". The date and role-reversal cases
are constructed to match the failure modes described from the real test document (an
invented "ends on" date; an obligation attached to the wrong party), since those specific
rows aren't in this dataset's own held-out split.
"""
from app.services import consistency_guard as cg


def test_digit_hallucination_is_corrected_when_unambiguous():
    original = "3. The Tenant has to pay Rs. 26000/- as Security Deposit for making good damage."
    generated = ("The tenant must pay 266,000 as a security deposit for making good the "
                 "damage to furniture, fittings and fixtures.")
    fixed = cg.repair_digit_hallucination(original, generated)
    assert "266,000" not in fixed
    assert "26,000" in fixed


def test_digit_hallucination_left_alone_when_ambiguous():
    # Two numbers on each side - no safe 1:1 mapping, so nothing should change.
    original = "Rent is Rs. 15000/- and the deposit is Rs. 45000/-."
    generated = "The rent is 15500 and the deposit is 45500."
    assert cg.repair_digit_hallucination(original, generated) == generated


def test_digit_hallucination_leaves_matching_numbers_alone():
    original = "The deposit is Rs. 25000/-."
    generated = "The deposit is 25,000 rupees."
    assert cg.repair_digit_hallucination(original, generated) == generated


def test_invented_date_is_stripped_when_source_has_no_date():
    original = "The Licensee shall vacate the premises upon termination of this agreement."
    generated = "You must vacate the premises, and the agreement ends on 15th March 2027."
    fixed = cg.strip_invented_dates(original, generated)
    assert "2027" not in fixed
    assert "vacate the premises" in fixed


def test_date_left_alone_when_source_already_has_one():
    # Source dates legal-phrased ("Nth day of Month, Year") must be recognised, not just
    # "Month Nth" / "Nth Month" - otherwise every such clause looks date-free and trips a
    # false strip on a merely-reworded date.
    original = "This agreement begins with effect from the 1st day of January, 2021."
    generated = "The agreement begins on January 1, 2021."
    assert cg.strip_invented_dates(original, generated) == generated


def test_role_reversal_detected_and_falls_back():
    original = "The Tenant shall pay all maintenance charges for the said premises."
    generated = "The owner must pay all maintenance charges for the premises."
    fixed = cg.guard_role_reversal(original, generated)
    assert fixed == cg._ROLE_SWAP_FALLBACK


def test_role_reversal_left_alone_when_roles_match():
    original = "The Tenant shall pay all maintenance charges for the said premises."
    generated = "You must pay all maintenance charges for the premises."
    assert cg.guard_role_reversal(original, generated) == generated


def test_role_reversal_left_alone_when_ambiguous():
    # Both parties mentioned near the verb - too ambiguous to judge, must not be touched.
    original = "If the Tenant fails to pay rent, the Landlord may terminate and the Tenant must vacate."
    generated = "If you fail to pay rent, the owner may terminate and you must vacate."
    assert cg.guard_role_reversal(original, generated) == generated


def test_repair_runs_all_three_checks():
    original = "The Tenant has to pay Rs. 26000/- as Security Deposit before possession."
    generated = "The tenant must pay 266,000 as a security deposit before possession."
    fixed = cg.repair(original, generated)
    assert "26,000" in fixed and "266,000" not in fixed
