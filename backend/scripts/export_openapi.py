"""
Regenerate docs/openapi.json from the live FastAPI schema.

WHY: docs/openapi.json is a committed snapshot, not auto-generated - nothing regenerated it when a
route or schema changed, so it silently drifted from the real API (caught 2 months stale, missing
2 dev endpoints and 2 schemas, as of 2026-11-26). tests/test_openapi_contract.py now fails if this
file is out of date again; re-run this script to fix that failure.

USAGE (from backend/, so `app` resolves on the path):
    python -m scripts.export_openapi
"""
from __future__ import annotations

import json
from pathlib import Path

from app.main import app

OUT_PATH = Path(__file__).resolve().parent.parent / "docs" / "openapi.json"


def export() -> dict:
    schema = app.openapi()
    OUT_PATH.write_text(json.dumps(schema, indent=2), encoding="utf-8")
    return schema


if __name__ == "__main__":
    export()
    print(f"Wrote {OUT_PATH}")
