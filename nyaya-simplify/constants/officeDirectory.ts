// ---------------------------------------------------------------------------
// Phase 4 — Office lookup.
//
// HARD CONSTRAINT: India has no public, geo-searchable API for notaries, and no
// open *official* API for Sub-Registrar offices. So this file contains NO
// invented addresses and NO invented phone numbers.
//
// What it does instead is honest by construction:
//   • The 33 district names of Gujarat are public, stable facts — safe to ship.
//   • Every "find an office" action is a Google Maps deep-link built from the
//     district the user picks. Maps holds the live, authoritative data; we just
//     hand off to it and say so in the UI.
//   • Police stations are the one case with a real, keyless open dataset:
//     OpenStreetMap via the Overpass API. It is queried live, attributed, and
//     labelled as OSM data — never cached, never presented as authoritative.
//   • Official portals are linked (deep, to the exact service), never scraped.
//
// If a curated SRO directory is ever added, it must cite the official source
// and carry a "last verified" date, exactly like constants/stampDutyRules.ts.
// ---------------------------------------------------------------------------

import osmSnapshot from '@/assets/data/osm-places-gujarat.json';

/** The 33 districts of Gujarat (public administrative data). */
export const GUJARAT_DISTRICTS: string[] = [
  'Ahmedabad',
  'Amreli',
  'Anand',
  'Aravalli',
  'Banaskantha',
  'Bharuch',
  'Bhavnagar',
  'Botad',
  'Chhota Udaipur',
  'Dahod',
  'Dang',
  'Devbhumi Dwarka',
  'Gandhinagar',
  'Gir Somnath',
  'Jamnagar',
  'Junagadh',
  'Kachchh',
  'Kheda',
  'Mahisagar',
  'Mehsana',
  'Morbi',
  'Narmada',
  'Navsari',
  'Panchmahal',
  'Patan',
  'Porbandar',
  'Rajkot',
  'Sabarkantha',
  'Surat',
  'Surendranagar',
  'Tapi',
  'Vadodara',
  'Valsad',
];

export const OFFICIAL_PORTALS = {
  garvi: { label: 'GARVI — e-stamp', url: 'https://garvi.gujarat.gov.in' },
  /**
   * GARVI's official Sub-Registrar appointment scheduler — district → office →
   * date. This is the live service, not the portal home page, so linking it
   * turns "go to GARVI" into an action the user can finish.
   */
  garviAppointment: {
    label: 'GARVI — book a Sub-Registrar slot',
    url: 'https://garvi.gujarat.gov.in/FrmViewAppointment_New.aspx',
  },
  /**
   * Gujarat Police tenant verification (eGujCop).
   *
   * NOTE: the web citizen portal at gujhome.gujarat.gov.in/portal/webHP is
   * currently an unfinished template — it literally serves "Page Under
   * Construction", its /portal/ shell only posts back to that same page, and
   * every login/registration route 404s. So we link the official Citizen First
   * app instead, which is the same eGujCop service on a working client.
   * Published by Home Department, Government of Gujarat.
   */
  tenantVerification: {
    label: 'Citizen First — Gujarat Police app',
    url: 'https://play.google.com/store/apps/details?id=com.tcs.digigov.mobility.dhs.citizen.gj',
  },
  revenue: {
    label: 'Gujarat Revenue Department (registration)',
    url: 'https://revenuedepartment.gujarat.gov.in/',
  },
  /**
   * Government of India Notary Portal (Department of Legal Affairs) — where
   * notaries appointed under the Notaries Act, 1952 are onboarded. It is an
   * official reference, NOT a searchable "near me" directory, and the UI says so.
   */
  notaryPortal: {
    label: 'Notary Portal — Govt. of India',
    url: 'https://notary.gov.in/',
  },
};

/**
 * "Search X around these coordinates" Google Maps link. The `/maps/search/<q>/@lat,lon,zoom`
 * path is the long-standing form the Maps app and web both honour; the documented
 * `api=1` scheme has no location parameter, so it would search around wherever Maps
 * last was instead of where the user is now.
 */
export function mapsSearchNearUrl(query: string, lat: number, lon: number, zoom = 15): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${lat.toFixed(
    5,
  )},${lon.toFixed(5)},${zoom}z`;
}

/**
 * Google Maps search deep-link. Uses the documented Maps URL scheme so the
 * native app opens when installed, and the browser otherwise.
 */
export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query,
  )}`;
}

export type OfficeKind = 'sro' | 'police' | 'notary';

export const OFFICE_KINDS: {
  kind: OfficeKind;
  label: string;
  icon: 'business-outline' | 'shield-outline' | 'document-text-outline';
  /** Prefix used to build the Maps query. */
  query: string;
  note: string;
  /**
   * Set when the office is actually found/booked on an official portal rather
   * than Maps. The row then leads with this action and Maps becomes the
   * secondary "get directions" step.
   */
  portal?: { label: string; url: string };
  /**
   * Surfaced only once the agreement term needs registration (s.17, Registration
   * Act 1908). Hidden for terms under 12 months so the screen never offers a
   * Sub-Registrar booking the user is not legally required to make — the same
   * branch the Phase-4 step already applies.
   */
  mandatoryOnly?: boolean;
}[] = [
  {
    kind: 'sro',
    label: 'Sub-Registrar office',
    icon: 'business-outline',
    query: 'Sub Registrar Office',
    note: 'Where a 12-month-plus lease is registered. There is no Sub-Registrar directory on OpenStreetMap, so the official district → office list lives inside GARVI’s booking form.',
    portal: {
      label: 'Book a slot on GARVI',
      url: OFFICIAL_PORTALS.garviAppointment.url,
    },
    mandatoryOnly: true,
  },
  {
    kind: 'police',
    label: 'Police station',
    icon: 'shield-outline',
    query: 'police station',
    note: 'File the tenant / landlord verification form at the station covering the flat.',
  },
  {
    kind: 'notary',
    label: 'Notary',
    icon: 'document-text-outline',
    query: 'notary',
    note: 'Practice near court complexes. No public registry exists, so Maps is the accurate source. Use “Find a notary near me” below to search around your location.',
  },
];

export function officeQuery(kind: OfficeKind, district: string | null): string {
  const meta = OFFICE_KINDS.find((o) => o.kind === kind);
  const base = meta ? meta.query : 'notary';
  return district ? `${base} ${district} Gujarat` : `${base} Gujarat`;
}

// ---------------------------------------------------------------------------
// Official next actions, attached to the Phase-4 step they belong to. Linking
// the exact service (not the portal home page) is the difference between a dead
// link and an errand the user can actually finish from the couch.
// ---------------------------------------------------------------------------

export interface StepPortalAction {
  label: string;
  url: string;
  icon: 'calendar-outline' | 'shield-checkmark-outline' | 'phone-portrait-outline';
  note: string;
}

export const STEP_PORTAL_ACTIONS: Record<string, StepPortalAction> = {
  reg_sub_registrar: {
    label: 'Book a slot on GARVI',
    url: OFFICIAL_PORTALS.garviAppointment.url,
    icon: 'calendar-outline',
    note: 'Official appointment scheduler — pick your district, Sub-Registrar office and date.',
  },
  reg_police_verification: {
    label: 'Verify tenant online',
    url: OFFICIAL_PORTALS.tenantVerification.url,
    icon: 'phone-portrait-outline',
    note: 'The police web portal is under construction, so use the official Citizen First app to file tenant verification from home.',
  },
};

// ---------------------------------------------------------------------------
// Nearby police stations — OpenStreetMap via the Overpass API.
//
// Overpass is free and keyless, so it is the only honest way to list real
// station names without inventing them. Its coverage in India is uneven, so
// every result is attributed and labelled as OSM data, and Google Maps stays
// the fallback wherever it comes back empty.
// ---------------------------------------------------------------------------

/**
 * Public Overpass instances, tried in order. The main server regularly answers
 * 429/504 "at capacity" (seen during development), so one mirror failing must
 * not kill the feature in a demo.
 */
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

/** Per-endpoint budget. A healthy instance answers a 5–8 km query in 1–3 s. */
const OVERPASS_TIMEOUT_MS = 12_000;

/**
 * overpass-api.de's nginx answers a default/library User-Agent with HTTP 406
 * (verified: curl's own UA is refused). An identifying User-Agent is required,
 * and is Overpass etiquette in any case.
 */
const OVERPASS_HEADERS = {
  'Content-Type': 'application/x-www-form-urlencoded',
  'User-Agent': 'NyayaSimplify/1.0 (rental-agreement assist)',
};

/** ODbL requires this credit wherever OSM data is displayed. */
export const OSM_ATTRIBUTION = 'Data © OpenStreetMap contributors (ODbL)';

/** Placeholder for a station that exists in OSM but carries no `name` tag. */
const UNNAMED_STATION = 'Police station (unnamed on OSM)';

/** What a "notary hub" result actually is — shown as a label in the UI. */
export type NotaryHubKind = 'notary' | 'court' | 'office';

export interface NearbyPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Straight-line distance from the search origin, in kilometres. */
  distanceKm: number;
  /** Only set for notary-hub results. */
  hubKind?: NotaryHubKind;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** Great-circle distance in km. Straight-line — not a driving distance. */
function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * earthKm * Math.asin(Math.sqrt(a));
}

/**
 * Run an Overpass QL query, falling through the mirrors on network error,
 * timeout or a non-2xx answer. Throws only when every mirror failed, so the
 * caller can fall back to a Google Maps link.
 */
async function runOverpass(query: string): Promise<OverpassElement[]> {
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: OVERPASS_HEADERS,
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Overpass ${endpoint} responded ${res.status}`);
      const json = (await res.json()) as { elements?: OverpassElement[] };
      return json.elements ?? [];
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError ?? new Error('All Overpass mirrors failed');
}

/** `nwr[...]` for node/way/relation around a point, e.g. aroundAll('["amenity"="police"]', ...) */
function aroundAll(filter: string, radiusM: number, lat: number, lon: number): string {
  return `nwr${filter}(around:${radiusM},${lat},${lon});`;
}

/**
 * Turn raw elements into places, nearest first. The same building often comes
 * back as both a node and a way, so named places are deduped by name (keeping
 * the nearest); unnamed ones stay distinct.
 */
function toPlaces(
  elements: OverpassElement[],
  lat: number,
  lon: number,
  name: (el: OverpassElement) => string | null,
  hubKind?: (el: OverpassElement) => NotaryHubKind,
): NearbyPlace[] {
  const byKey = new Map<string, NearbyPlace>();
  for (const el of elements) {
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (typeof elLat !== 'number' || typeof elLon !== 'number') continue;
    const label = name(el);
    if (!label) continue;
    const id = `${el.type}/${el.id}`;
    const place: NearbyPlace = {
      id,
      name: label,
      lat: elLat,
      lon: elLon,
      distanceKm: haversineKm(lat, lon, elLat, elLon),
      hubKind: hubKind?.(el),
    };
    const key = el.tags?.name ? label.toLowerCase() : id;
    const prev = byKey.get(key);
    if (!prev || place.distanceKm < prev.distanceKm) byKey.set(key, place);
  }
  return [...byKey.values()].sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Ask Overpass for police stations within `radiusM` of a point, nearest first.
 * Throws on network / HTTP failure so the caller can fall back to Maps.
 */
async function fetchPoliceLive(
  lat: number,
  lon: number,
  radiusM = 5000,
): Promise<NearbyPlace[]> {
  const query =
    '[out:json][timeout:25];(' +
    aroundAll('["amenity"="police"]', radiusM, lat, lon) +
    ');out center;';
  const elements = await runOverpass(query);
  return toPlaces(elements, lat, lon, (el) => el.tags?.name?.trim() || UNNAMED_STATION);
}

// ---------------------------------------------------------------------------
// "Notary hubs" — individual notaries are almost never mapped on OSM in India,
// but they reliably sit at court complexes and next to Sub-Registrar / Collector /
// Mamlatdar offices. So we list those places (plus the rare mapped notary) and
// label them honestly as "where notaries usually sit", not as notaries.
// ---------------------------------------------------------------------------

const NOTARY_NAME = 'notary|notarial|नोटरी|નોટરી';
const OFFICE_NAME = 'registrar|collector|mamlatdar|tehsil|taluka seva|jan seva|કલેક્ટર|મામલતદાર|સબ.?રજીસ્ટ્રાર';

function classifyHub(el: OverpassElement): NotaryHubKind {
  const tags = el.tags ?? {};
  const name = tags.name ?? '';
  if (tags.office === 'notary' || new RegExp(NOTARY_NAME, 'i').test(name)) return 'notary';
  if (tags.amenity === 'courthouse') return 'court';
  return 'office';
}

const HUB_FALLBACK_NAME: Record<NotaryHubKind, string> = {
  notary: 'Notary (unnamed on OSM)',
  court: 'Court complex (unnamed on OSM)',
  office: 'Government office (unnamed on OSM)',
};

/** Notaries first (rare but exact), then courts, then offices — each nearest first. */
const HUB_ORDER: Record<NotaryHubKind, number> = { notary: 0, court: 1, office: 2 };

async function fetchHubsLive(
  lat: number,
  lon: number,
  radiusM = 8000,
  limit = 8,
): Promise<NearbyPlace[]> {
  const query =
    '[out:json][timeout:25];(' +
    aroundAll('["office"="notary"]', radiusM, lat, lon) +
    aroundAll(`["name"~"${NOTARY_NAME}",i]`, radiusM, lat, lon) +
    aroundAll('["amenity"="courthouse"]', radiusM, lat, lon) +
    aroundAll('["government"="register_office"]', radiusM, lat, lon) +
    aroundAll(`["office"="government"]["name"~"${OFFICE_NAME}",i]`, radiusM, lat, lon) +
    ');out center;';
  const elements = await runOverpass(query);
  const places = toPlaces(
    elements,
    lat,
    lon,
    (el) => el.tags?.name?.trim() || HUB_FALLBACK_NAME[classifyHub(el)],
    classifyHub,
  );
  return places
    .sort(
      (a, b) =>
        HUB_ORDER[a.hubKind ?? 'office'] - HUB_ORDER[b.hubKind ?? 'office'] ||
        a.distanceKm - b.distanceKm,
    )
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Bundled snapshot — the primary source inside Gujarat.
//
// The public Overpass servers are often "at capacity" (they failed for every
// request during testing), which made "near me" useless exactly when a user
// needed it. Police stations, courts and registrar offices change rarely, so
// backend/scripts/build_osm_places.py extracts them once from an OpenStreetMap
// download into assets/data/osm-places-gujarat.json. Lookups inside that area
// are then computed on the phone: instant, offline, never "server busy".
// Live Overpass is only used outside the snapshot area.
// ---------------------------------------------------------------------------

type SnapshotRow = [number, number, string];

const SNAPSHOT = osmSnapshot as unknown as {
  generatedAt: string;
  bbox: [number, number, number, number];
  police: SnapshotRow[];
  notary: SnapshotRow[];
  court: SnapshotRow[];
  office: SnapshotRow[];
};

/** Date the bundled data was extracted, shown under results ("OSM snapshot · 2026-11-18"). */
export const SNAPSHOT_DATE = SNAPSHOT.generatedAt;

export function inSnapshotArea(lat: number, lon: number): boolean {
  const [s, w, n, e] = SNAPSHOT.bbox;
  return lat >= s && lat <= n && lon >= w && lon <= e;
}

/**
 * Nearest rows from the snapshot. Everything within `radiusKm`; if that finds
 * fewer than `minResults` (rural areas), widen to the nearest few within
 * `maxKm` so the user still gets somewhere to go.
 */
function nearestFromSnapshot(
  rows: { row: SnapshotRow; kind: string }[],
  lat: number,
  lon: number,
  radiusKm: number,
  limit: number,
  unnamed: (kind: string) => string,
  minResults = 3,
  // OSM coverage in India is patchy (e.g. no court mapped in Surat), so never
  // present something 40 km away as "nearby" — beyond this the UI points to Maps.
  maxKm = 15,
): (NearbyPlace & { kind: string })[] {
  const all = rows
    .map(({ row, kind }, i) => ({
      id: `snap/${kind}/${i}`,
      name: row[2] || unnamed(kind),
      lat: row[0],
      lon: row[1],
      distanceKm: haversineKm(lat, lon, row[0], row[1]),
      kind,
    }))
    .filter((p) => p.distanceKm <= maxKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  const within = all.filter((p) => p.distanceKm <= radiusKm);
  return (within.length >= minResults ? within : all.slice(0, minResults)).slice(0, limit);
}

const tag = (kind: string) => (row: SnapshotRow) => ({ row, kind });

/**
 * Police stations near a point, nearest first. Bundled snapshot inside Gujarat
 * (instant, offline); live Overpass elsewhere. Throws only if the live lookup
 * fails, so the caller can fall back to a Maps link.
 */
export async function fetchNearbyPoliceStations(
  lat: number,
  lon: number,
  radiusM = 5000,
): Promise<NearbyPlace[]> {
  if (inSnapshotArea(lat, lon)) {
    return nearestFromSnapshot(
      SNAPSHOT.police.map(tag('police')),
      lat,
      lon,
      radiusM / 1000,
      10,
      () => UNNAMED_STATION,
    );
  }
  return fetchPoliceLive(lat, lon, radiusM);
}

/**
 * Notary hubs near a point: mapped notaries first, then courts, then offices.
 * Same snapshot-first strategy as police stations.
 */
export async function fetchNotaryHubs(
  lat: number,
  lon: number,
  radiusM = 8000,
  limit = 8,
): Promise<NearbyPlace[]> {
  if (!inSnapshotArea(lat, lon)) return fetchHubsLive(lat, lon, radiusM, limit);
  const kinds: NotaryHubKind[] = ['notary', 'court', 'office'];
  const found = nearestFromSnapshot(
    kinds.flatMap((k) => SNAPSHOT[k].map(tag(k))),
    lat,
    lon,
    radiusM / 1000,
    50,
    (k) => HUB_FALLBACK_NAME[k as NotaryHubKind],
  );
  return found
    .map(({ kind, ...p }) => ({ ...p, hubKind: kind as NotaryHubKind }))
    .sort(
      (a, b) =>
        HUB_ORDER[a.hubKind] - HUB_ORDER[b.hubKind] || a.distanceKm - b.distanceKm,
    )
    .slice(0, limit);
}

/** Google Maps deep-link that drops a pin on exact coordinates. */
export function mapsCoordUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lon}`;
}
