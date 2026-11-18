import json

import pytest

from app.config import settings
from app.schemas import ChatTurn, Clause, KeyTerms
from app.services import chat_service

CLAUSES = [
    Clause(clause_id=0, kind="preamble", original_clause="This agreement is between Mr. Shah (Licensor) and Ms. Patel (Licensee)."),
    Clause(clause_id=1, original_clause="The Licensee shall pay a monthly licence fee of Rs. 25,000 on or before the 5th.",
           clause_type="rent_payment", risk_level="safe"),
    Clause(clause_id=2, original_clause="The Licensee has paid a refundable security deposit of Rs. 75,000 which shall be "
           "returned without interest after vacating, less any deductions.", clause_type="security_deposit",
           risk_level="caution", risk_reason="No refund deadline is stated."),
    Clause(clause_id=3, original_clause="Either party may terminate this agreement by giving 7 days written notice.",
           clause_type="termination", risk_level="risky"),
    Clause(clause_id=4, original_clause="The Licensee shall bear electricity and water charges.", clause_type="utilities",
           risk_level="safe"),
]


@pytest.fixture
def real_mode(monkeypatch):
    monkeypatch.setattr(settings, "chat_mode", "real")
    monkeypatch.setattr(settings, "chat_provider", "groq")
    monkeypatch.setattr(settings, "groq_api_key", "test-key")


def test_bm25_ranks_deposit_clause_first():
    ranked = chat_service.bm25_rank("When will my deposit be refunded?", [c for c in CLAUSES if c.kind == "clause"])
    assert ranked[0][1].clause_id == 2


def test_type_hint_finds_clause_without_word_overlap():
    ranked = chat_service.bm25_rank("Can the owner kick me out?", [c for c in CLAUSES if c.kind == "clause"])
    assert ranked[0][1].clause_id == 3


def test_small_doc_goes_in_whole_and_big_doc_is_trimmed():
    ctx, _ = chat_service.select_context("deposit", CLAUSES)
    assert [c.clause_id for c in ctx] == [0, 1, 2, 3, 4]
    ctx, _ = chat_service.select_context("deposit refund", CLAUSES, focus_clause_id=4, max_chars=300, top_k=1)
    ids = [c.clause_id for c in ctx]
    assert 2 in ids and 4 in ids and 0 in ids and 3 not in ids


def test_parse_drops_hallucinated_ids_and_tolerates_fences():
    raw = '```json\n{"answer": "Yes.", "source_clause_ids": [2, "#3", 99, "x"], "follow_up_questions": ["a", "b", "c", "d"]}\n```'
    answer, ids, follow = chat_service.parse_llm_output(raw, valid_ids={1, 2, 3})
    assert answer == "Yes." and ids == [2, 3] and follow == ["a", "b", "c"]


@pytest.mark.parametrize("raw", ["not json at all", '{"answer": ""}', "{broken"])
def test_parse_rejects_bad_output(raw):
    with pytest.raises(chat_service.LLMError):
        chat_service.parse_llm_output(raw, valid_ids={1})


def test_no_key_falls_back_to_keyword_stub(monkeypatch):
    monkeypatch.setattr(settings, "chat_mode", "real")
    monkeypatch.setattr(settings, "groq_api_key", None)
    res = chat_service.answer("How much is the security deposit?", CLAUSES)
    assert res.ml_mode == "stub" and res.source_clause_ids == [2] and "[STUB]" not in res.answer


def test_llm_answer_is_grounded_and_prompt_is_built(real_mode, monkeypatch):
    seen = {}

    def fake_llm(messages):
        seen["messages"] = messages
        return json.dumps({"answer": "थोड़ा", "source_clause_ids": [0, 2, 42],
                           "follow_up_questions": ["कब लौटेगा?"]})

    monkeypatch.setattr(chat_service, "call_llm", fake_llm)
    res = chat_service.answer(
        "deposit kab milega?", CLAUSES, key_terms=KeyTerms(deposit_amount=75000), language="hi",
        history=[ChatTurn(role="user", content="hi"), ChatTurn(role="assistant", content="hello")],
        focus_clause_id=2, reading_level="senior",
    )
    assert res.ml_mode == "real"
    assert res.source_clause_ids == [2]          # 42 hallucinated, 0 is the preamble (not a UI clause)
    assert res.follow_up_questions == ["कब लौटेगा?"]

    msgs = seen["messages"]
    assert msgs[0]["role"] == "system" and "Hindi" in msgs[0]["content"]
    assert [m["role"] for m in msgs[1:]] == ["user", "assistant", "user"]
    user = msgs[-1]["content"]
    assert "<agreement>" in user and "#2 | security deposit | risk: caution" in user
    assert "No refund deadline" in user and "75,000" in user and "clause #2" in user


def test_llm_failure_falls_back(real_mode, monkeypatch):
    def boom(messages):
        raise chat_service.LLMError("timeout")

    monkeypatch.setattr(chat_service, "call_llm", boom)
    res = chat_service.answer("deposit refund?", CLAUSES)
    assert res.ml_mode == "stub" and res.source_clause_ids == [2]


def test_rate_limit(monkeypatch):
    monkeypatch.setattr(settings, "chat_rate_limit_per_min", 2)
    assert chat_service.check_rate_limit("rl-doc", now=1000.0)
    assert chat_service.check_rate_limit("rl-doc", now=1001.0)
    assert not chat_service.check_rate_limit("rl-doc", now=1002.0)
    assert chat_service.check_rate_limit("rl-doc", now=1062.0)


def test_gemini_payload_shape(monkeypatch):
    monkeypatch.setattr(settings, "chat_provider", "gemini")
    monkeypatch.setattr(settings, "gemini_api_key", "g-key")
    captured = {}

    class Resp:
        status_code = 200

        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": '{"answer": "ok"}'}]}}]}

    class FakeClient:
        def post(self, url, headers, json, timeout):
            captured.update(url=url, headers=headers, body=json)
            return Resp()

    monkeypatch.setattr(chat_service, "_http", lambda: FakeClient())
    out = chat_service.call_llm([{"role": "system", "content": "S"}, {"role": "user", "content": "U"},
                                 {"role": "assistant", "content": "A"}])
    assert out == '{"answer": "ok"}'
    assert captured["headers"] == {"x-goog-api-key": "g-key"}
    assert captured["body"]["systemInstruction"]["parts"][0]["text"] == "S"
    assert [c["role"] for c in captured["body"]["contents"]] == ["user", "model"]
    assert captured["body"]["generationConfig"]["thinkingConfig"] == {"thinkingLevel": settings.chat_gemini_thinking}


@pytest.mark.parametrize("q,lang", [("hi", "en"), ("Hello!", "en"), ("नमस्ते", "hi"), ("Thank you!", "gu"), ("ok thanks", "en")])
def test_small_talk_is_answered_locally(q, lang, monkeypatch):
    def no_llm(messages):
        raise AssertionError("small talk must not call the LLM")

    monkeypatch.setattr(chat_service, "call_llm", no_llm)
    res = chat_service.answer(q, CLAUSES, language=lang)
    assert res.answer and res.source_clause_ids == [] and len(res.follow_up_questions) == 3
    assert "could not find" not in res.answer


def test_real_questions_are_not_small_talk():
    assert chat_service.small_talk("hi, when is rent due?", "en") is None
    assert chat_service.small_talk("thanks but what about the deposit", "en") is None


def test_auto_provider_picks_whichever_key_is_set(monkeypatch):
    monkeypatch.setattr(settings, "chat_provider", "auto")
    monkeypatch.setattr(settings, "groq_api_key", None)
    monkeypatch.setattr(settings, "gemini_api_key", "g")
    assert chat_service.active_provider() == "gemini"
    monkeypatch.setattr(settings, "gemini_api_key", "  ")
    monkeypatch.setattr(settings, "groq_api_key", "q")
    assert chat_service.active_provider() == "groq"
    monkeypatch.setattr(settings, "groq_api_key", None)
    assert chat_service.active_provider() is None
