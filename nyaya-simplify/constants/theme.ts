// ---------------------------------------------------------------------------
// NyayaSimplify — Design tokens / theme constants
// ---------------------------------------------------------------------------

export const Colors = {
  primary: '#1565C0',
  primaryLight: '#1E88E5',
  primaryDark: '#0D47A1',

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
