// ---------------------------------------------------------------------------
// Deadline engine — pure date maths for the Key Dates screen.
//
// Every date on that screen is computed here from (agreement date, term,
// notice) plus a cited statutory rule. Nothing is typed in by hand, and
// nothing is guessed: if the inputs are unparseable we return null rather
// than a plausible-looking wrong date.
//
// STATUTORY BASIS
//   Registration Act, 1908 — s.17 : lease of 12 months or more is
//     compulsorily registrable (why 11-month agreements exist).
//   Registration Act, 1908 — s.23 : a document must be presented for
//     registration within 4 months of execution.
//   Registration Act, 1908 — s.25 : a document presented after 4 months but
//     within a further 4 months (i.e. by month 8) may be accepted on payment
//     of a fine. Beyond that it is not accepted at all.
// ---------------------------------------------------------------------------

/** s.17 — at or above this term, registration is compulsory. */
export const MANDATORY_REGISTRATION_MONTHS = 12;
/** s.23 — months from execution to present the document. */
export const REGISTRATION_WINDOW_MONTHS = 4;
/** s.25 — outer limit, with fine. */
export const REGISTRATION_GRACE_MONTHS = 8;

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

interface Ymd {
  y: number;
  m: number; // 1-12
  d: number; // 1-31
}

/** Strict `YYYY-MM-DD` parse + real-calendar check (rejects 2025-02-31). */
export function parseISODate(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.trim());
  if (!match) return null;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

function toISO({ y, m, d }: Ymd): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Calendar-month arithmetic that clamps to the end of the target month:
 * 31 Jan + 1 month = 28/29 Feb, not 3 March.
 */
export function addMonths(iso: string, months: number): string | null {
  const parsed = parseISODate(iso);
  if (!parsed) return null;

  const cursor = new Date(Date.UTC(parsed.y, parsed.m - 1, 1));
  cursor.setUTCMonth(cursor.getUTCMonth() + months);

  const y = cursor.getUTCFullYear();
  const m = cursor.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();

  return toISO({ y, m, d: Math.min(parsed.d, lastDay) });
}

/** Whole days from `fromISO` to `toISO` (positive = in the future). */
export function diffDays(fromISO: string, toISO: string): number | null {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  if (!a || !b) return null;
  const ms =
    Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
  return Math.round(ms / 86_400_000);
}

export function todayISO(): string {
  const now = new Date();
  return toISO({
    y: now.getFullYear(),
    m: now.getMonth() + 1,
    d: now.getDate(),
  });
}

/** `2026-03-04` → `4 Mar 2026`, for display only. */
export function formatDisplayDate(iso: string): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  return `${parsed.d} ${MONTH_ABBR[parsed.m - 1]} ${parsed.y}`;
}

export interface KeyDates {
  agreementDate: string;
  endDate: string;
  noticeDeadline: string;
  registrationDeadline: string;
  graceDeadline: string;
  /** s.17 — false means registration is optional for this term. */
  registrationRequired: boolean;
}

/**
 * All dates the Key Dates screen shows. Returns null when the agreement date
 * or term is not usable, so the caller can render the empty state.
 */
export function computeKeyDates(
  agreementDate: string,
  termMonths: number,
  noticeMonths: number,
): KeyDates | null {
  if (!parseISODate(agreementDate) || termMonths <= 0) return null;

  const endDate = addMonths(agreementDate, termMonths);
  if (!endDate) return null;

  const noticeDeadline =
    addMonths(endDate, -Math.max(0, noticeMonths)) ?? endDate;

  return {
    agreementDate,
    endDate,
    noticeDeadline,
    registrationDeadline:
      addMonths(agreementDate, REGISTRATION_WINDOW_MONTHS) ?? agreementDate,
    graceDeadline:
      addMonths(agreementDate, REGISTRATION_GRACE_MONTHS) ?? agreementDate,
    registrationRequired: termMonths >= MANDATORY_REGISTRATION_MONTHS,
  };
}
