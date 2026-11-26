"""docs/openapi.json is a committed snapshot, not auto-generated - this fails loudly instead of
letting it silently drift from the real API again (see scripts/export_openapi.py)."""
import json
from pathlib import Path

from app.main import app

COMMITTED = Path(__file__).parent.parent / "docs" / "openapi.json"


def test_committed_openapi_matches_live_schema():
    live = app.openapi()
    committed = json.loads(COMMITTED.read_text(encoding="utf-8"))
    assert committed == live, (
        "docs/openapi.json is out of date - from backend/, run `python -m scripts.export_openapi` "
        "and commit the result."
    )
