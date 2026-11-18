"""
Build the bundled "nearby places" snapshot used by the app's Register & Verify screen.

WHY: the app used to query the public Overpass API live. Those free servers are frequently at
capacity ("502 / all query workers busy"), so "Find police stations near me" failed for real
users. Police stations, courts and registrar offices change rarely, so we extract them ONCE from
an OpenStreetMap extract and ship a small JSON inside the app; "near me" is then computed on the
phone - instant, offline, and never "server busy".

USAGE (developer machine, not the app):
    pip install osmium
    # Gujarat sits in Geofabrik's "western-zone" extract (~220 MB):
    curl -L -o western-zone.osm.pbf https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf
    python backend/scripts/build_osm_places.py western-zone.osm.pbf

Writes nyaya-simplify/assets/data/osm-places-gujarat.json. Re-run every few months to refresh.
Data (c) OpenStreetMap contributors, ODbL - the app shows this attribution next to every result.
"""
from __future__ import annotations

import json
import math
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import osmium

# Gujarat + a small margin (also covers Daman, Diu, Dadra & Nagar Haveli and border towns).
BBOX = (20.05, 68.05, 24.75, 74.55)  # south, west, north, east

NOTARY_RE = re.compile(r"notary|notarial|नोटरी|નોટરી", re.I)
OFFICE_RE = re.compile(
    r"registrar|collector|mamlatdar|tehsil|taluka seva|jan seva|કલેક્ટર|મામલતદાર|સબ.?રજીસ્ટ્રાર", re.I)
LATIN_RE = re.compile(r"[A-Za-z]")

# OSM has mistagged amenity=police objects ("Digital Printer") and police-owned places that are not
# where a citizen files anything (parade grounds, jails, staff quarters). A named police feature must
# look like a station / post / office; unnamed ones are kept (they are usually real stations).
POLICE_OK_RE = re.compile(
    r"police|chowki|chauki|thana|station|outpost|\bpost\b|\bps\b|commissioner|headquarter|"
    r"પોલીસ|પો\.?\s?સ્ટે|થાણ|पुलिस|थाना|चौकी", re.I)
POLICE_BAD_RE = re.compile(
    r"parade|ground|jail|prison|\bquarters?\b|colony|\blines?\b|training|academy|hospital|school|"
    r"housing|stadium|petrol|pump|canteen|museum", re.I)

OUT = Path(__file__).resolve().parents[2] / "nyaya-simplify" / "assets" / "data" / "osm-places-gujarat.json"


def classify(tags) -> str | None:
    """police | notary | court | office | None - same rules the app used for its live query."""
    name = tags.get("name", "")
    if tags.get("amenity") == "police":
        name = display_name(tags)
        if name and (not POLICE_OK_RE.search(name) or POLICE_BAD_RE.search(name)):
            return None
        return "police"
    if tags.get("office") == "notary" or NOTARY_RE.search(name):
        return "notary"
    if tags.get("amenity") == "courthouse":
        return "court"
    if tags.get("government") == "register_office":
        return "office"
    if tags.get("office") == "government" and OFFICE_RE.search(name):
        return "office"
    return None


def display_name(tags) -> str:
    """The app UI is English-first: prefer name:en when the main name has no Latin letters."""
    name = (tags.get("name") or "").strip()
    en = (tags.get("name:en") or "").strip()
    if en and not LATIN_RE.search(name):
        return en
    return name or en


def in_bbox(lat: float, lon: float) -> bool:
    s, w, n, e = BBOX
    return s <= lat <= n and w <= lon <= e


class Collector(osmium.SimpleHandler):
    def __init__(self) -> None:
        super().__init__()
        self.rows: list[tuple[str, float, float, str]] = []

    def _add(self, tags, lat: float, lon: float) -> None:
        kind = classify(tags)
        if kind and in_bbox(lat, lon):
            self.rows.append((kind, lat, lon, display_name(tags)))

    def node(self, n) -> None:
        if n.tags and n.location.valid():
            self._add(n.tags, n.location.lat, n.location.lon)

    def way(self, w) -> None:
        # buildings / compounds: use the mean of the outline's nodes as the point
        if not w.tags or classify(w.tags) is None:
            return
        pts = [(nd.lat, nd.lon) for nd in w.nodes if nd.location.valid()]
        if pts:
            self._add(w.tags, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def km(a: tuple[float, float], b: tuple[float, float]) -> float:
    dlat = math.radians(b[0] - a[0])
    dlon = math.radians(b[1] - a[1])
    h = math.sin(dlat / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dlon / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def _norm(name: str) -> str:
    return re.sub(r"[^a-z0-9ऀ-૿]+", " ", name.lower()).strip()


def dedupe(rows):
    """A station is often mapped as both a node and a building outline (or twice by different
    mappers) - keep one per normalised name within 1 km."""
    kept: list[tuple[str, float, float, str]] = []
    for row in rows:
        kind, lat, lon, name = row
        dup = any(k == kind and nm and _norm(nm) == _norm(name) and km((la, lo), (lat, lon)) < 1.0
                  for k, la, lo, nm in kept)
        if not dup:
            kept.append(row)
    return kept


def main(pbf: str) -> None:
    c = Collector()
    c.apply_file(pbf, locations=True)  # locations=True gives ways their node coordinates
    rows = dedupe(c.rows)

    def pack(kind: str):
        # [lat, lon, name] with 5 decimals (~1 m) keeps the bundle small
        return [[round(lat, 5), round(lon, 5), name] for k, lat, lon, name in rows if k == kind]

    data = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "source": f"OpenStreetMap extract ({Path(pbf).name})",
        "attribution": "Data © OpenStreetMap contributors (ODbL)",
        "bbox": list(BBOX),
        "police": pack("police"),
        "notary": pack("notary"),
        "court": pack("court"),
        "office": pack("office"),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    counts = {k: len(data[k]) for k in ("police", "notary", "court", "office")}
    print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB) {counts}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
