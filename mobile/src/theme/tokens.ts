// KharchaAI Premium Banking & Fintech Design Tokens
// Strict Color System:
// - Deep Navy: #102B5C
// - Royal Blue: #2457A7
// - Soft White: #F5F7FA
// - Ice Blue: #DCE6F5
// - Charcoal: #252D3A
// - Muted Gold: #D5B45B (rare accent use)

import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Primary & Navy Foundation
  deepNavy: '#102B5C',         // Primary hero, headers, dominant dark anchor
  deepNavyDark: '#0A1C3E',     // Ultra deep background / card contrast
  royalBlue: '#2457A7',        // Primary action color, active tabs, buttons
  royalBlueHover: '#1D4687',   // Button active state
  iceBlue: '#DCE6F5',          // Soft badge, chip, and highlight backgrounds
  iceBlueSubtle: '#EDF3FC',    // Very soft tinted surfaces
  charcoal: '#252D3A',         // High-contrast primary text
  charcoalMuted: '#525F75',    // Secondary label / supporting text
  charcoalLight: '#8C9BAE',    // Subtle timestamps & placeholder text
  mutedGold: '#D5B45B',        // High-value AI accent & badge (limited use)
  mutedGoldLight: '#FAF4E1',   // Warm subtle gold tint

  // Semantic surfaces
  background: '#F5F7FA',       // Premium soft white / cool grey background
  surfaceCard: '#FFFFFF',      // Crisp card background
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#EDF2F8',    // Inactive chips & inner input backgrounds
  surfaceBorder: '#E1E8F2',    // Hairline border
  surfaceBorderLight: '#EDF2F7',

  // Text hierarchy
  textPrimary: '#252D3A',      // Charcoal
  textSecondary: '#525F75',    // Slate/Charcoal Muted
  textTertiary: '#8C9BAE',     // Neutral grey
  textInverse: '#FFFFFF',
  textBrand: '#102B5C',
  textLink: '#2457A7',

  // Status & Financial Indicators
  success: '#1D8A58',          // Refined banking green (only for +credits)
  successLight: '#E8F6EF',
  warning: '#D5B45B',          // Muted Gold
  warningLight: '#FAF4E1',
  danger: '#D9383A',           // Clean banking red (expenses / alerts)
  dangerLight: '#FDECEC',
  info: '#2457A7',             // Royal Blue
  infoLight: '#DCE6F5',

  // Banking category tags (curated palette)
  categoryGrocery: '#2457A7',
  categoryElectricity: '#3A6BB7',
  categoryGas: '#D5B45B',
  categoryWater: '#4B7CC4',
  categoryTransport: '#102B5C',
  categoryHealth: '#9A4A62',
  categoryEducation: '#324773',
  categoryOther: '#64748B',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 9999,
};

export const TYPOGRAPHY = {
  fontSizes: {
    hero: 32,
    title1: 24,
    title2: 20,
    title3: 17,
    headline: 16,
    body: 14,
    callout: 13,
    caption: 12,
    micro: 11,
    nano: 10,
  },
  lineHeights: {
    hero: 38,
    title1: 30,
    title2: 26,
    title3: 22,
    headline: 22,
    body: 20,
    callout: 18,
    caption: 16,
    micro: 14,
    nano: 12,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
  },
};

export const SHADOWS = {
  subtle: Platform.select({
    ios: {
      shadowColor: '#102B5C',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }),
  card: Platform.select({
    ios: {
      shadowColor: '#102B5C',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#102B5C',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
    },
    android: {
      elevation: 8,
    },
    default: {},
  }),
};

export const ANDROID_SAFE_INSETS = {
  statusBarHeight: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  bottomNavHeight: 68,
  contentPaddingBottom: 96,
};
