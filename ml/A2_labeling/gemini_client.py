"""Thin wrapper around google-genai: pacing, retries with exponential backoff, JSON parsing."""
import json, re, time, random
import config


class QuotaExhausted(Exception):
    """Raised when retries can't get past a 429 - usually the daily quota is used up."""


class GeminiClient:
    def __init__(self):
        from google import genai            # imported here so --dry-run works without the SDK/key
        if not config.API_KEY:
            raise SystemExit("GEMINI_API_KEY missing. Put it in ml/.env (never commit that file).")
        self.genai = genai
        self.client = genai.Client(api_key=config.API_KEY)
        self.min_gap = 60.0 / max(config.REQUESTS_PER_MINUTE, 1)
        self._last = 0.0
        self.calls = 0

    def _pace(self):
        wait = self.min_gap - (time.time() - self._last)
        if wait > 0:
            time.sleep(wait)
        self._last = time.time()

    def generate_json(self, system: str, prompt: str, temperature: float, model: str) -> dict:
        from google.genai import types, errors
        cfg = dict(system_instruction=system, temperature=temperature,
                   response_mime_type="application/json")
        if config.THINKING_BUDGET is not None:
            cfg["thinking_config"] = types.ThinkingConfig(thinking_budget=config.THINKING_BUDGET)

        for attempt in range(config.MAX_RETRIES + 1):
            self._pace()
            try:
                self.calls += 1
                resp = self.client.models.generate_content(
                    model=model, contents=prompt, config=types.GenerateContentConfig(**cfg))
                return parse_json(resp.text or "")
            except errors.APIError as e:
                retryable = e.code == 429 or (e.code or 0) >= 500
                if not retryable or attempt == config.MAX_RETRIES:
                    if e.code == 429:
                        raise QuotaExhausted(str(e)) from e
                    raise
                delay = min(2 ** (attempt + 1), 60) + random.uniform(0, 1)   # 2,4,8,16,32s (+jitter)
                print(f"    API {e.code}: retrying in {delay:.0f}s")
                time.sleep(delay)


def parse_json(text: str) -> dict:
    """Accept plain JSON, or JSON wrapped in ``` fences. Keeps key order (needed for the CoT check)."""
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    return json.loads(t)
