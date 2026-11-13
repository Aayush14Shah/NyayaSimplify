// ---------------------------------------------------------------------------
// NyayaSimplify — Design tokens / theme constants
// ---------------------------------------------------------------------------
import type { ClauseType, ComprehensionLevel, RiskLevel } from '@/types';

export const Colors = {
  primary: '#1565C0',
  primaryLight: '#1E88E5',
  primaryDark: '#0D47A1',
  primarySoft: '#E3F2FD',

  background: '#F5F7FA',
  surface: '#FFFFFF',
  card: '#FFFFFF',

  text: '#1A1A2E',
  textSecondary: '#6B7280',
  textLight: '#9CA3AF',

  safe: '#16A34A',
  safeBackground: '#F0FDF4',

  caution: '#CA8A04',
  cautionBackground: '#FFFBEB',

  risky: '#DC2626',
  riskyBackground: '#FEF2F2',

  border: '#E5E7EB',
  divider: '#F3F4F6',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  hero: 32,
} as const;

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

/** Icon sizing scale — keeps icon dimensions on a consistent rhythm. */
export const IconSize = {
  sm: 18,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

/** Shared motion durations (ms). Kept token-driven so transitions feel cohesive. */
export const Duration = {
  press: 150, // high-frequency feedback (better-ui: <=150ms)
  fast: 200,
  base: 280,
  slow: 420,
  stagger: 80, // per-item entrance offset (~100ms per better-ui, tightened for lists)
} as const;

/** Soft layered shadow for elevated surfaces (structure kept via borders where needed). */
export const Shadows = {
  card: {
    shadowColor: '#0B1B33',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  raised: {
    shadowColor: '#0B1B33',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;

/**
 * Risk presentation tokens. Color is never the only signal — every level also
 * carries a text label and (in the badge) an icon for accessibility.
 */
export interface RiskMetaTokens {
  label: string;
  color: string;
  background: string;
  summary: string;
}

export const RISK_META: Record<RiskLevel, RiskMetaTokens> = {
  safe: {
    label: 'Safe',
    color: Colors.safe,
    background: Colors.safeBackground,
    summary: 'Matches standard practice',
  },
  caution: {
    label: 'Caution',
    color: Colors.caution,
    background: Colors.cautionBackground,
    summary: 'Worth a closer look',
  },
  risky: {
    label: 'Risky',
    color: Colors.risky,
    background: Colors.riskyBackground,
    summary: 'Potential red flag for tenants',
  },
};

/**
 * Reading-level presentation tokens. Labels describe the reading effort, not
 * the reader (no age terms), and are the single source of truth for the UI.
 * The level itself can only be changed in Settings.
 */
export interface ComprehensionMetaTokens {
  label: string;
  description: string;
}

export const COMPREHENSION_META: Record<
  ComprehensionLevel,
  ComprehensionMetaTokens
> = {
  teen: {
    label: 'Simple',
    description: 'Simple words and short sentences',
  },
  adult: {
    label: 'Standard',
    description: 'Plain language, no legal background needed',
  },
  senior: {
    label: 'Extra Clear',
    description: 'Extra clear wording that avoids dense numbers',
  },
};

/** Human-readable labels for machine clause types. Must match ClauseType in types/index.ts. */
export const CLAUSE_TYPE_LABELS: Record<ClauseType, string> = {
  rent_payment: 'Rent Payment',
  security_deposit: 'Security Deposit',
  termination: 'Termination',
  maintenance: 'Maintenance',
  penalty_and_damages: 'Penalty & Damages',
  utilities: 'Utilities',
  subletting_and_assignment: 'Subletting',
  notice_period: 'Notice Period',
  inspection: 'Inspection',
  alterations_and_fixtures: 'Alterations & Fixtures',
  taxes_and_charges: 'Taxes & Charges',
  dispute_resolution: 'Dispute Resolution',
  lease_term: 'Lease Term',
  permitted_use_and_occupancy: 'Permitted Use',
  renewal_option: 'Renewal Option',
  other: 'Other',
};
