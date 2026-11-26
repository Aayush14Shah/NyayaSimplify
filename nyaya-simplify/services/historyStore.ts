// ---------------------------------------------------------------------------
// R10 — On-device History (privacy by design)
//
// The backend keeps a scan only in memory and forgets it on restart. The user's
// history therefore lives ONLY on this phone, in AsyncStorage:
//
//   nyayasimplify.history.index.v1      -> HistoryEntry[]  (small; loaded on launch)
//   nyayasimplify.history.doc.v1.<id>   -> Document        (full analysis; loaded on open)
//
// One key per document keeps every entry well under Android's ~2 MB per-item
// limit, and the History list never has to parse every saved agreement.
// No image and no server copy is kept. Every call is best-effort: storage
// failures never break the app, they just mean "not saved".
// ---------------------------------------------------------------------------
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Document } from '@/types';

const INDEX_KEY = 'nyayasimplify.history.index.v1';
const DOC_PREFIX = 'nyayasimplify.history.doc.v1.';
const ENABLED_KEY = 'nyayasimplify.history.enabled';

/** Oldest agreements beyond this are dropped automatically. */
export const HISTORY_LIMIT = 20;

/** What the History list needs — no clause text. */
export interface HistoryEntry {
  id: string;
  title: string;
  scanDate: string; // YYYY-MM-DD
  savedAt: string; // ISO timestamp of the first save
  clauseCount: number;
  risky: number;
  caution: number;
}

export function toHistoryEntry(doc: Document, savedAt?: string): HistoryEntry {
  return {
    id: doc.id,
    title: doc.title,
    scanDate: doc.scanDate,
    savedAt: savedAt ?? new Date().toISOString(),
    clauseCount: doc.clauses.length,
    risky: doc.clauses.filter((c) => c.riskLevel === 'risky').length,
    caution: doc.clauses.filter((c) => c.riskLevel === 'caution').length,
  };
}

function isEntry(value: unknown): value is HistoryEntry {
  const v = value as HistoryEntry;
  return !!v && typeof v.id === 'string' && typeof v.title === 'string';
}

export async function loadHistoryIndex(): Promise<HistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export async function saveHistoryIndex(entries: HistoryEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(entries));
  } catch {
    // best-effort
  }
}

export async function loadHistoryDocument(id: string): Promise<Document | null> {
  try {
    const raw = await AsyncStorage.getItem(DOC_PREFIX + id);
    if (!raw) return null;
    const doc = JSON.parse(raw) as Document;
    return doc && Array.isArray(doc.clauses) ? doc : null;
  } catch {
    return null;
  }
}

export async function saveHistoryDocument(doc: Document): Promise<boolean> {
  try {
    await AsyncStorage.setItem(DOC_PREFIX + doc.id, JSON.stringify(doc));
    return true;
  } catch {
    return false; // e.g. storage full — the caller keeps it out of the index
  }
}

export async function removeHistoryDocuments(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    await AsyncStorage.multiRemove(ids.map((id) => DOC_PREFIX + id));
  } catch {
    // best-effort
  }
}

/** Saving is ON unless the user turned it off in Settings. */
export async function loadHistoryEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ENABLED_KEY)) !== 'false';
  } catch {
    return true;
  }
}

export async function saveHistoryEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // best-effort
  }
}

/** 2026-11-18 -> 18-11-2026 (Indian day-first order, no locale data needed). */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return y && m && d ? `${d}-${m}-${y}` : isoDate;
}

// ---- Journey checklist (R8) — only the ticked step ids, never document data ----
const JOURNEY_KEY = 'nyayasimplify.journey.v1';

/** The agreement the journey checklist is tracking (shown on Home / Checklist). */
export interface JourneyAgreement {
  id: string;
  title: string;
  scanDate: string;
}

export interface SavedJourney {
  doneStepIds: string[];
  docTracker: Record<string, true>;
  agreement: JourneyAgreement | null;
}

export async function loadJourney(): Promise<SavedJourney | null> {
  try {
    const raw = await AsyncStorage.getItem(JOURNEY_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedJourney;
    return {
      doneStepIds: Array.isArray(v?.doneStepIds) ? v.doneStepIds : [],
      docTracker: v?.docTracker && typeof v.docTracker === 'object' ? v.docTracker : {},
      agreement: v?.agreement && typeof v.agreement.id === 'string' ? v.agreement : null,
    };
  } catch {
    return null;
  }
}

export async function saveJourney(journey: SavedJourney): Promise<void> {
  try {
    await AsyncStorage.setItem(JOURNEY_KEY, JSON.stringify(journey));
  } catch {
    // best-effort
  }
}
