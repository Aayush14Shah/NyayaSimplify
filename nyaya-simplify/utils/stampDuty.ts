// ---------------------------------------------------------------------------
// Pure stamp-duty calculator (Gujarat). No I/O, no state — trivially testable.
// The rule data (and its official sources) live in constants/stampDutyRules.ts.
// ---------------------------------------------------------------------------
import {
  GUJARAT_ADDITIONAL_DUTY_RATE,
  GUJARAT_DUTY_SLABS,
  type DutyConfidence,
  type DutySlab,
  type PropertyKind,
} from '@/constants/stampDutyRules';

export interface StampDutyInput {
  propertyKind: PropertyKind;
  /** Monthly rent in Rs. */
  monthlyRent: number;
  /** Agreement term in months. */
  termMonths: number;
}

export interface StampDutyResult {
  /** Statutory duty before the 40% additional duty. */
  basicDuty: number;
  /** The 40% additional duty — s.3A, Gujarat Stamp Act, 1958. */
  additionalDuty: number;
  /** basicDuty + additionalDuty — what you actually pay for the e-stamp. */
  totalDuty: number;
  /** Matched slab label, e.g. "Under 12 months". */
  slabLabel: string;
  /** Statutory basis, shown to the user. */
  basis: string;
  confidence: DutyConfidence;
  /** Average annual rent used for rate-based slabs (Rs.). */
  averageAnnualRent: number;
  /** True when the slab is a flat fee — rent plays no part in the maths. */
  isFlat: boolean;
  /** Percentage of the average annual rent (rate slabs only), e.g. 0.01. */
  rate: number | null;
  /** Statutory minimum for this slab (rate slabs only). */
  floor: number | null;
  /** averageAnnualRent × rate, before the floor is applied (rate slabs only). */
  rateDuty: number | null;
  /** True when the floor, not the rate, decided the basic duty. */
  floorApplied: boolean;
}

function findSlab(termMonths: number): DutySlab {
  return (
    GUJARAT_DUTY_SLABS.find(
      (s) =>
        s.upToMonthsExclusive === null || termMonths < s.upToMonthsExclusive,
    ) ?? GUJARAT_DUTY_SLABS[GUJARAT_DUTY_SLABS.length - 1]
  );
}

export function estimateGujaratStampDuty(
  input: StampDutyInput,
): StampDutyResult {
  const monthlyRent = Number.isFinite(input.monthlyRent)
    ? Math.max(0, input.monthlyRent)
    : 0;
  const averageAnnualRent = monthlyRent * 12;
  const slab = findSlab(input.termMonths);
  const kind = input.propertyKind;

  let basicDuty: number;
  let rate: number | null = null;
  let floor: number | null = null;
  let rateDuty: number | null = null;
  let floorApplied = false;

  if (slab.flat) {
    basicDuty = slab.flat[kind];
  } else {
    rate = slab.rate?.[kind] ?? 0;
    floor = slab.min?.[kind] ?? 0;
    rateDuty = averageAnnualRent * rate;
    floorApplied = rateDuty < floor;
    basicDuty = Math.max(rateDuty, floor);
  }

  const roundedBasic = Math.round(basicDuty);
  const additionalDuty = Math.round(roundedBasic * GUJARAT_ADDITIONAL_DUTY_RATE);

  return {
    basicDuty: roundedBasic,
    additionalDuty,
    totalDuty: roundedBasic + additionalDuty,
    slabLabel: slab.label,
    basis: slab.basis,
    confidence: slab.confidence,
    averageAnnualRent,
    isFlat: Boolean(slab.flat),
    rate,
    floor,
    rateDuty,
    floorApplied,
  };
}

/**
 * Indian-grouped rupee string, e.g. 150000 -> "1,50,000".
 * Hand-rolled so we never depend on Intl/Hermes locale data being present.
 */
export function groupRupees(value: number): string {
  const n = Math.round(Math.abs(value));
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
}
