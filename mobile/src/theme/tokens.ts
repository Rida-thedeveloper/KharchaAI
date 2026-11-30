// KharchaAI – Soft Lavender / Purple Design Tokens
// Design Reference Theme:
// - Background: Soft Lavender-White (#F0EFFF / #EEF0FB)
// - Primary accent: Deep Purple (#7C4DFF)
// - Secondary accent: Indigo (#5C6BC0) for income bars
// - Expense accent: Orange-Red (#FF7043)
// - Card Surface: Pure White (#FFFFFF)
// - Text: Deep charcoal (#1A1A2E) and muted grey (#6B7080)

import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Primary – Purple Foundation
  deepNavy: '#7C4DFF',         // Purple hero — headers, dominant card, brand badge
  deepNavyDark: '#6241D4',     // Darker purple — gradient bottom
  royalBlue: '#7C4DFF',        // Primary action color, buttons, active highlights
  royalBlueHover: '#6241D4',   // Button active state
  iceBlue: '#EDE9FF',          // Soft purple badge / chip backgrounds
  iceBlueSubtle: '#F5F3FF',    // Very soft purple-tinted surfaces
  charcoal: '#1A1A2E',         // High-contrast primary text
  charcoalMuted: '#6B7080',    // Secondary label / supporting text
  charcoalLight: '#9EA3B2',    // Subtle timestamps & placeholder text
  mutedGold: '#FF7043',        // Orange-red accent (expenses)
  mutedGoldLight: '#FFF3EE',   // Soft orange tint
  goldVibrant: '#FF8A65',      // Brighter orange

  // Semantic surfaces
  background: '#F0EFFF',       // Soft lavender-white
  surfaceCard: '#FFFFFF',      // Crisp card background
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#EDEBFF',    // Inactive chips & inner input backgrounds
  surfaceBorder: '#E0DCFF',    // Hairline border – purple-tinted
  surfaceBorderLight: '#EAE7FF',

  // Text hierarchy
  textPrimary: '#1A1A2E',
  textSecondary: '#6B7080',
  textTertiary: '#9EA3B2',
  textInverse: '#FFFFFF',
  textBrand: '#7C4DFF',
  textLink: '#7C4DFF',

  // Status & Financial Indicators
  success: '#5C6BC0',          // Indigo-blue (income / positive)
  successLight: '#E8EAF6',
  warning: '#FF9800',          // Amber
  warningLight: '#FFF8E1',
  danger: '#FF7043',           // Orange-red (expenses / anomalies)
  dangerLight: '#FFF3EE',
  info: '#7C4DFF',             // Purple
  infoLight: '#EDE9FF',

  // Chart category palette (vibrant)
  categoryGrocery: '#7C4DFF',   // Purple
  categoryElectricity: '#E8D44D', // Yellow
  categoryGas: '#4CAF50',       // Green
  categoryWater: '#5C6BC0',     // Indigo
  categoryTransport: '#FF7043', // Orange
  categoryHealth: '#E91E63',    // Pink
  categoryEducation: '#00BCD4', // Cyan
  categoryOther: '#9EA3B2',     // Grey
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
