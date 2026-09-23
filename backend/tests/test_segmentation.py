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
