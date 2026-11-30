// KharchaAI design system — dark-first, calm fintech palette.
// Violet for brand and AI, green for healthy money, amber for caution, red for overspend.

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = ThemeMode | 'system';

export interface ThemeColors {
  // Surfaces
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceAlt: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  overlay: string;

  // Text
  text: string;
  textSecondary: string;
  textTertiary: string;
  textOnBrand: string;

  // Brand & semantic
  primary: string;
  primarySoft: string;
  primaryText: string;
  mint: string;
  mintSoft: string;
  saffron: string;
  saffronSoft: string;
  coral: string;
  coralSoft: string;
  sky: string;
  skySoft: string;
  pink: string;

  // Nav
  navBackground: string;
  navBorder: string;

  // Inputs
  inputBackground: string;
  placeholder: string;

  shadow: string;
}

export interface ThemeGradients {
  hero: [string, string, ...string[]];
  brand: [string, string, ...string[]];
  mint: [string, string, ...string[]];
  saffron: [string, string, ...string[]];
  coral: [string, string, ...string[]];
  sky: [string, string, ...string[]];
  screen: [string, string, ...string[]];
  glowA: string;
  glowB: string;
}

export const DARK_COLORS: ThemeColors = {
  background: '#0C0B12',
  backgroundAlt: '#110F19',
  surface: '#16141F',
  surfaceAlt: '#1C1928',
  surfaceRaised: '#252135',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.12)',
  overlay: 'rgba(3,4,8,0.72)',

  text: '#F2F4F8',
  textSecondary: '#A39FB5',
  textTertiary: '#6B6780',
  textOnBrand: '#FFFFFF',

  primary: '#8E6CF0',
  primarySoft: 'rgba(142,108,240,0.15)',
  primaryText: '#BBA6FA',
  mint: '#34C38F',
  mintSoft: 'rgba(52,195,143,0.13)',
  saffron: '#E9A23B',
  saffronSoft: 'rgba(233,162,59,0.13)',
  coral: '#EF5A6F',
  coralSoft: 'rgba(239,90,111,0.13)',
  sky: '#4FA3E0',
  skySoft: 'rgba(79,163,224,0.13)',
  pink: '#D46BA3',

  navBackground: 'rgba(22,20,31,0.97)',
  navBorder: 'rgba(255,255,255,0.07)',

  inputBackground: '#110F19',
  placeholder: '#5E5A72',

  shadow: '#000000',
};

export const LIGHT_COLORS: ThemeColors = {
  background: '#F6F5FA',
  backgroundAlt: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F2F0F8',
  surfaceRaised: '#FFFFFF',
  border: 'rgba(15,23,42,0.07)',
  borderStrong: 'rgba(15,23,42,0.14)',
  overlay: 'rgba(15,23,42,0.40)',

  text: '#111827',
  textSecondary: '#566074',
  textTertiary: '#8A93A6',
  textOnBrand: '#FFFFFF',

  primary: '#6A46D9',
  primarySoft: 'rgba(106,70,217,0.09)',
  primaryText: '#5B38C9',
  mint: '#14966A',
  mintSoft: 'rgba(20,150,106,0.10)',
  saffron: '#C27C0E',
  saffronSoft: 'rgba(194,124,14,0.10)',
  coral: '#D63A55',
  coralSoft: 'rgba(214,58,85,0.09)',
  sky: '#2F7EC4',
  skySoft: 'rgba(47,126,196,0.10)',
  pink: '#B9478A',

  navBackground: 'rgba(255,255,255,0.98)',
  navBorder: 'rgba(15,23,42,0.08)',

  inputBackground: '#F6F5FA',
  placeholder: '#A0A8B8',

  shadow: '#1E1438',
};

export const DARK_GRADIENTS: ThemeGradients = {
  hero: ['#3D2A78', '#2D1F5C', '#211843'],
  brand: ['#8E6CF0', '#7652DE'],
  mint: ['#34C38F', '#27A578'],
  saffron: ['#E9A23B', '#D48A22'],
  coral: ['#EF5A6F', '#D9435A'],
  sky: ['#4FA3E0', '#3D86C6'],
  screen: ['#0F0D17', '#0C0B12'],
  glowA: 'rgba(142,108,240,0.12)',
  glowB: 'rgba(52,195,143,0.04)',
};

export const LIGHT_GRADIENTS: ThemeGradients = {
  hero: ['#5B3CC4', '#4A2FA6', '#3A2486'],
  brand: ['#7350E0', '#5E3CCB'],
  mint: ['#1AA673', '#14906A'],
  saffron: ['#D99227', '#C27C0E'],
  coral: ['#E04A63', '#C93550'],
  sky: ['#3A8BD0', '#2F7EC4'],
  screen: ['#F8F7FC', '#F4F2FA'],
  glowA: 'rgba(106,70,217,0.06)',
  glowB: 'rgba(20,150,106,0.00)',
};
