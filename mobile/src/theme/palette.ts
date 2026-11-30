// KharchaAI design system — dark-first, calm fintech palette.
// Indigo for brand and AI, green for healthy money, amber for caution, red for overspend.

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
  background: '#0B0D14',
  backgroundAlt: '#10131C',
  surface: '#141823',
  surfaceAlt: '#1A1F2C',
  surfaceRaised: '#222837',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.12)',
  overlay: 'rgba(3,4,8,0.72)',

  text: '#F2F4F8',
  textSecondary: '#9AA3B5',
  textTertiary: '#636C80',
  textOnBrand: '#FFFFFF',

  primary: '#6E7BF2',
  primarySoft: 'rgba(110,123,242,0.14)',
  primaryText: '#A3ACFA',
  mint: '#34C38F',
  mintSoft: 'rgba(52,195,143,0.13)',
  saffron: '#E9A23B',
  saffronSoft: 'rgba(233,162,59,0.13)',
  coral: '#EF5A6F',
  coralSoft: 'rgba(239,90,111,0.13)',
  sky: '#4FA3E0',
  skySoft: 'rgba(79,163,224,0.13)',
  pink: '#D46BA3',

  navBackground: 'rgba(20,24,35,0.97)',
  navBorder: 'rgba(255,255,255,0.07)',

  inputBackground: '#10131C',
  placeholder: '#566074',

  shadow: '#000000',
};

export const LIGHT_COLORS: ThemeColors = {
  background: '#F5F6F9',
  backgroundAlt: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F3F7',
  surfaceRaised: '#FFFFFF',
  border: 'rgba(15,23,42,0.07)',
  borderStrong: 'rgba(15,23,42,0.14)',
  overlay: 'rgba(15,23,42,0.40)',

  text: '#111827',
  textSecondary: '#566074',
  textTertiary: '#8A93A6',
  textOnBrand: '#FFFFFF',

  primary: '#4F5BD5',
  primarySoft: 'rgba(79,91,213,0.09)',
  primaryText: '#4351C8',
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

  inputBackground: '#F5F6F9',
  placeholder: '#A0A8B8',

  shadow: '#0F172A',
};

export const DARK_GRADIENTS: ThemeGradients = {
  hero: ['#2A3170', '#1E2350', '#171B3B'],
  brand: ['#6E7BF2', '#5865E0'],
  mint: ['#34C38F', '#27A578'],
  saffron: ['#E9A23B', '#D48A22'],
  coral: ['#EF5A6F', '#D9435A'],
  sky: ['#4FA3E0', '#3D86C6'],
  screen: ['#0D1018', '#0B0D14'],
  glowA: 'rgba(110,123,242,0.10)',
  glowB: 'rgba(52,195,143,0.04)',
};

export const LIGHT_GRADIENTS: ThemeGradients = {
  hero: ['#3B47B8', '#2F3A9E', '#26307F'],
  brand: ['#5763DD', '#4551C9'],
  mint: ['#1AA673', '#14906A'],
  saffron: ['#D99227', '#C27C0E'],
  coral: ['#E04A63', '#C93550'],
  sky: ['#3A8BD0', '#2F7EC4'],
  screen: ['#F7F8FB', '#F3F4F8'],
  glowA: 'rgba(79,91,213,0.05)',
  glowB: 'rgba(20,150,106,0.00)',
};
