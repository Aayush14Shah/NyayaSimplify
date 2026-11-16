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
};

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
    note: 'Practice near court complexes. No public registry exists, so Maps is the accurate source.',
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

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';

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

export interface NearbyPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Straight-line distance from the search origin, in kilometres. */
  distanceKm: number;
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
 * Ask Overpass for police stations within `radiusM` of a point, nearest first.
 * Throws on network / HTTP failure so the caller can fall back to Maps.
 */
export async function fetchNearbyPoliceStations(
  lat: number,
  lon: number,
  radiusM = 5000,
): Promise<NearbyPlace[]> {
  const query =
    '[out:json][timeout:25];' +
    `(node["amenity"="police"](around:${radiusM},${lat},${lon});` +
    `way["amenity"="police"](around:${radiusM},${lat},${lon});` +
    `relation["amenity"="police"](around:${radiusM},${lat},${lon}););` +
    'out center;';

  const res = await fetch(OVERPASS_ENDPOINT, {
    method: 'POST',
    headers: OVERPASS_HEADERS,
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`Overpass responded ${res.status}`);

  const json = (await res.json()) as {
    elements?: {
      type: string;
      id: number;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }[];
  };

  // Overpass returns the same station as both a node and a way, so dedupe by
  // name — keeping the nearest — or the list shows it twice.
  const byName = new Map<string, NearbyPlace>();
  for (const el of json.elements ?? []) {
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (typeof elLat !== 'number' || typeof elLon !== 'number') continue;
    const id = `${el.type}/${el.id}`;
    const name = el.tags?.name?.trim() || UNNAMED_STATION;
    const place: NearbyPlace = {
      id,
      name,
      lat: elLat,
      lon: elLon,
      distanceKm: haversineKm(lat, lon, elLat, elLon),
    };
    // Unnamed elements have no name to merge on, so they stay distinct.
    const key = name === UNNAMED_STATION ? id : name.toLowerCase();
    const prev = byName.get(key);
    if (!prev || place.distanceKm < prev.distanceKm) byName.set(key, place);
  }
  return [...byName.values()].sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Google Maps deep-link that drops a pin on exact coordinates. */
export function mapsCoordUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lon}`;
}
