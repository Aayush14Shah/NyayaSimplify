from app.services.pii_redactor import redact


def test_phone_number_is_redacted():
    text = "Contact the landlord at +91 9876543210 for any queries."
    out = redact(text)
    assert "9876543210" not in out and "[PHONE REDACTED]" in out


def test_email_is_redacted():
    text = "That notice shall be emailed to owner@example.com immediately."
    out = redact(text)
    assert "owner@example.com" not in out and "[EMAIL REDACTED]" in out


def test_aadhaar_is_redacted():
    text = "The Aadhaar number 1234 5678 9123 is recorded for verification."
    out = redact(text)
    assert "1234 5678 9123" not in out and "[AADHAAR REDACTED]" in out


def test_pan_is_redacted():
    text = "PAN number ABCDE1234F is on file."
    out = redact(text)
    assert "ABCDE1234F" not in out and "[PAN REDACTED]" in out


def test_ordinary_clause_text_is_left_alone():
    # Money amounts, dates and clause numbers must never be mistaken for PII.
    text = "That the Lessee shall pay a monthly rent of Rs.6,000/- before the 1st day of every month."
    assert redact(text) == text


def test_footer_contamination_spliced_at_page_break_is_redacted():
    # Real document: a footer/contact line leaked into clause 3's text because the clause spans a
    # page break ("...notice MAKE FINE (pages nagehrks.can '9911072228 in writing to the Lessor.").
    text = (
        'That the Lessee will have the option to terminate this lease by giving a month\'s notice '
        'MAKE FINE (pages nagehrks.can "9911072228 in writing to the Lessor.'
    )
    out = redact(text)
    assert "9911072228" not in out and "[PHONE REDACTED]" in out
