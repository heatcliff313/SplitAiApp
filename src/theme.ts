export const colors = {
  background: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EFE9',
  text: '#1C1917',
  textMuted: '#57534E',
  border: '#E0DDD6',
  primary: '#0F766E',
  primaryPressed: '#115E59',
  primarySoft: '#CCFBF1',
  accent: '#D97706',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  success: '#15803D',
  successSoft: '#DCFCE7',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const typography = {
  title: 30,
  heading: 22,
  subheading: 18,
  body: 16,
  small: 14,
  tiny: 12,
} as const;
