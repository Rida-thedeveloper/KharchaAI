// KharchaAI "Raat & Roshni" design system.
// Dark-first, bold and playful: electric violet for the AI brand, mint green for
// money that's safe, saffron for heads-ups and coral for overspending.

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
  background: '#090A13',
  backgroundAlt: '#0E1020',
  surface: '#141729',
  surfaceAlt: '#1B1F36',
  surfaceRaised: '#21264A',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',
  overlay: 'rgba(4,5,12,0.72)',

  text: '#F5F6FF',
  textSecondary: '#A3A8C6',
  textTertiary: '#6A7092',
  textOnBrand: '#FFFFFF',

  primary: '#8B6CFF',
  primarySoft: 'rgba(139,108,255,0.16)',
  primaryText: '#B6A4FF',
  mint: '#2EE6A6',
  mintSoft: 'rgba(46,230,166,0.14)',
  saffron: '#FFB84D',
  saffronSoft: 'rgba(255,184,77,0.15)',
  coral: '#FF5C7C',
  coralSoft: 'rgba(255,92,124,0.15)',
  sky: '#4CC9F0',
  skySoft: 'rgba(76,201,240,0.15)',
  pink: '#FF7AC6',

  navBackground: 'rgba(20,23,41,0.94)',
  navBorder: 'rgba(255,255,255,0.09)',

  inputBackground: '#0F1222',
  placeholder: '#5D6386',

  shadow: '#000000',
};

export const LIGHT_COLORS: ThemeColors = {
  background: '#F3F2FB',
  backgroundAlt: '#ECEAFA',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F5FD',
  surfaceRaised: '#FFFFFF',
  border: 'rgba(30,24,80,0.08)',
  borderStrong: 'rgba(30,24,80,0.16)',
  overlay: 'rgba(16,14,40,0.45)',

  text: '#14122B',
  textSecondary: '#5F5C7E',
  textTertiary: '#9592B0',
  textOnBrand: '#FFFFFF',

  primary: '#6A45FF',
  primarySoft: 'rgba(106,69,255,0.10)',
  primaryText: '#5A36F0',
  mint: '#0BB07B',
  mintSoft: 'rgba(11,176,123,0.11)',
  saffron: '#E58A00',
  saffronSoft: 'rgba(229,138,0,0.12)',
  coral: '#F0365F',
  coralSoft: 'rgba(240,54,95,0.10)',
  sky: '#0EA5D8',
  skySoft: 'rgba(14,165,216,0.11)',
  pink: '#E0489E',

  navBackground: 'rgba(255,255,255,0.96)',
  navBorder: 'rgba(30,24,80,0.08)',

  inputBackground: '#F4F3FB',
  placeholder: '#A9A6C4',

  shadow: '#2A1F7A',
};

export const DARK_GRADIENTS: ThemeGradients = {
  hero: ['#5B34F5', '#8B4DFF', '#C45CFF'],
  brand: ['#7A5CFF', '#A35CFF'],
  mint: ['#2EE6A6', '#12B8C8'],
  saffron: ['#FFC65C', '#FF8A4C'],
  coral: ['#FF6B8B', '#FF3D6E'],
  sky: ['#4CC9F0', '#4F7BFF'],
  screen: ['#0E0F22', '#090A13'],
  glowA: 'rgba(124,92,255,0.30)',
  glowB: 'rgba(46,230,166,0.14)',
};

export const LIGHT_GRADIENTS: ThemeGradients = {
  hero: ['#5B34F5', '#7F45FF', '#B44DFF'],
  brand: ['#6A45FF', '#9447FF'],
  mint: ['#12C98E', '#0AA6B5'],
  saffron: ['#FFB13D', '#FF7A3D'],
  coral: ['#FF5C7C', '#F0365F'],
  sky: ['#22B8E8', '#4F6BFF'],
  screen: ['#F6F4FF', '#F0EFFA'],
  glowA: 'rgba(106,69,255,0.14)',
  glowB: 'rgba(11,176,123,0.10)',
};
