from pathlib import Path

from app.services.segmentation import segment_pages, segment_text

FIXTURE = (Path(__file__).parent.parent / "sample_texts" / "synthetic_agreement.txt").read_text()


def _clauses(res):
    return [s for s in res.segments if s.kind == "clause"]


def test_numbered_agreement_splits_into_nine_clauses():
    res = segment_text(FIXTURE)
    assert res.strategy == "numbered"
    cl = _clauses(res)
    assert [c.clause_number for c in cl] == [str(i) for i in range(1, 10)]
    assert not res.warnings


def test_preamble_and_closing_are_separated():
    res = segment_text(FIXTURE)
    kinds = [s.kind for s in res.segments]
    assert kinds[0] == "preamble" and kinds[-1] == "closing"
    assert "WITNESSETH" in res.segments[0].text
    assert "IN WITNESS WHEREOF" in res.segments[-1].text
    assert "IN WITNESS" not in _clauses(res)[-1].text


def test_decimal_numbers_do_not_create_false_clauses():
    # clause 4 contains "10.5%" - must stay inside clause 4
    c4 = _clauses(segment_text(FIXTURE))[3]
    assert c4.clause_number == "4" and "10.5%" in c4.text


def test_nested_numbered_list_stays_inside_parent_clause():
    c6 = _clauses(segment_text(FIXTURE))[5]
    assert c6.clause_number == "6"
    assert "Electricity" in c6.text and "utility charges" in c6.text


def test_page_number_lines_are_removed_and_wrapped_lines_rejoined():
    c2 = _clauses(segment_text(FIXTURE))[1]
    assert "Page 1 of 2" not in c2.text
    assert "\n" not in c2.text
    assert "security deposit" in c2.text


def test_hyphenated_line_break_is_repaired():
    text = "1. The ten-\nant shall pay the rent on time every month without fail.\n2. Second clause text is long enough here.\n3. Third clause text is long enough here too."
    assert "tenant shall pay" in _clauses(segment_text(text))[0].text


def test_gap_recovery_on_ocr_space_loss_between_trigger_words():
    # Clause 2's number marker is totally lost to OCR, but its opening phrase survives with
    # the space between words dropped ("Thatthe"/"Licensorshall") - a recurring OCR failure
    # (it's what broke the real test document's clause 9/10 split), not wording specific to
    # one document. _THAT_START's gap-recovery inside _segment_numbered should still catch it.
    text = "\n".join([
        "1. First clause has enough words in it to pass the length check.",
        "Thatthe Original agreement will be retained by the Licensor for records.",
        "3. Third clause has enough words in it to pass the length check.",
        "Licensorshall deliver vacant possession on expiry of the term.",
        "5. Fifth clause has enough words in it to pass the length check.",
    ])
    res = segment_text(text)
    cl = _clauses(res)
    assert res.strategy == "numbered"
    assert [c.clause_number for c in cl] == ["1", None, "3", None, "5"]
    assert "Thatthe" not in cl[0].text and "Original agreement" in cl[1].text
    assert "Licensorshall" not in cl[2].text and "vacant possession" in cl[3].text
    assert any("recovered from clause-opening" in w for w in res.warnings)


def test_midline_marker_recovered_when_paragraph_break_is_lost():
    # Real document: clause 11's marker survived OCR intact, but mid-line, because OCR dropped
    # the paragraph break before it ("...of property. 11. It is hereby agreed..."), gluing it onto
    # the end of clause 10's text. By the time clause 10 is reached, several earlier markers (6/7/8
    # in the real case) have already been OCR-corrupted into symbols, so the running count is too
    # far behind for the main chain's +2 gap tolerance to accept 10/11/12 directly - they can only
    # be recovered as this gap's own increasing sub-sequence. Clause 11 must split out on its own,
    # not stay merged into clause 10.
    text = "\n".join([
        "1. First clause has enough words in it to pass the length check.",
        "2. Second clause has enough words in it to pass the length check.",
        "3. Third clause has enough words in it to pass the length check.",
        "4. Fourth clause has enough words in it to pass the length check.",
        "5. Fifth clause has enough words in it to pass the length check.",
        "10. Clause ten has enough words in it to pass the check. "
        "11. Clause eleven starts mid-line because OCR lost the break before it.",
        "12. Clause twelve has enough words in it to pass the length check.",
    ])
    res = segment_text(text)
    cl = _clauses(res)
    assert res.strategy == "numbered"
    assert [c.clause_number for c in cl] == ["1", "2", "3", "4", "5", "10", "11", "12"]
    assert "Clause ten" in cl[5].text and "Clause eleven" not in cl[5].text
    assert "Clause eleven" in cl[6].text
    assert any("recovered mid-sequence" in w for w in res.warnings)


def test_decimal_and_nested_list_do_not_trigger_midline_split():
    # "10.5%" must not be mistaken for a mid-line "10." marker, and a nested sub-list restarting
    # from 1 inside clause 6's own body must stay merged (same guarantee as the whole-line nested
    # list case, now also checked against the mid-line split pass).
    text = "\n".join([
        "1. First clause has enough words in it to pass the length check.",
        "2. Second clause has enough words in it to pass the length check.",
        "3. Interest accrues at i.e. 10.5% over a four month period, more words here.",
        "4. That the Tenant shall pay charges directly as follows below here.",
        "1. Electricity charges as per meter reading more words here too.",
        "2. Water and maintenance charges of the society more words here too.",
        "5. Fifth clause has enough words in it to pass the length check.",
    ])
    res = segment_text(text)
    cl = _clauses(res)
    assert [c.clause_number for c in cl] == ["1", "2", "3", "4", "5"]
    assert "10.5%" in cl[2].text
    assert "Electricity" in cl[3].text and "Water and maintenance" in cl[3].text


def test_missing_number_is_tolerated_and_warned():
    text = "\n".join([
        "1. First clause has enough words in it.",
        "2. Second clause has enough words in it.",
        "4. Fourth clause (3 was lost by OCR) has enough words.",
        "5. Fifth clause has enough words in it.",
    ])
    res = segment_text(text)
    assert len(_clauses(res)) == 4
    assert any("missing" in w for w in res.warnings)


def test_fallback_to_that_paragraphs_when_unnumbered():
    text = (
        "This agreement is between the parties named below.\n"
        "That the tenant shall pay rent monthly in advance.\n"
        "That the tenant shall not sublet the premises.\n"
        "That the owner may inspect the premises with notice.\n"
    )
    res = segment_text(text)
    assert res.strategy == "that" and len(_clauses(res)) == 3
    assert res.warnings  # fallback must be flagged


def test_fallback_to_paragraphs():
    text = (
        "The tenant shall pay rent every month before the fifth day.\n\n"
        "The owner shall return the deposit when the tenant vacates.\n\n"
        "Disputes will be settled in the local courts only."
    )
    res = segment_text(text)
    assert res.strategy == "paragraph" and len(_clauses(res)) == 3


def test_repeated_header_removed_across_pages():
    pages = [f"ABC REALTY RENT DEED\n{i}. Clause number {i} has plenty of words to pass the minimum length." for i in (1, 2, 3)]
    res = segment_pages(pages)
    assert all("ABC REALTY" not in s.text for s in res.segments)
    assert len(_clauses(res)) == 3


def test_empty_text_is_handled():
    res = segment_text("   \n \n")
    assert res.segments == [] and res.warnings
