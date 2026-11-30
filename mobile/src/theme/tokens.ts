// KharchaAI Private Wealth & Luxury Forest Green Design Tokens
// Design Reference Theme:
// - Primary Dark: Deep Forest Green (#0A2417 / #0F3220)
// - Secondary Accent: Champagne Gold (#D4AF37 / #C5A869)
// - Mint Indicator: Vivid Emerald / Mint (#10B981 / #34D399)
// - Background: Soft Luxury Off-White / Ivory Sage (#F3F5F0 / #F7F9F5)
// - Card Surface: Pure White (#FFFFFF) with crisp hairline border (#E2E7DE)
// - Text: Deep Charcoal Onyx (#111827) and Muted Sage (#6B7569)

import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Primary & Luxury Forest Green Foundation
  deepNavy: '#0B291A',         // Luxury Deep Forest Green hero, headers, dominant card
  deepNavyDark: '#071C11',     // Ultra deep background / card contrast
  royalBlue: '#123D28',        // Primary action color, buttons, active highlights
  royalBlueHover: '#0E3020',   // Button active state
  iceBlue: '#E8EFE8',          // Soft badge, chip, and highlight backgrounds
  iceBlueSubtle: '#F1F5F0',    // Very soft tinted surfaces
  charcoal: '#111827',         // High-contrast primary text
  charcoalMuted: '#5F6C5D',    // Secondary label / supporting text
  charcoalLight: '#8C988A',    // Subtle timestamps & placeholder text
  mutedGold: '#C5A869',        // Champagne / Warm Gold accent
  mutedGoldLight: '#FAF5E8',   // Warm subtle gold tint
  goldVibrant: '#E3BE6A',      // High-visibility gold tag & badge

  // Semantic surfaces
  background: '#F3F5F0',       // Luxury parchment / sage-tinted off-white
  surfaceCard: '#FFFFFF',      // Crisp card background
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#EAEFE7',    // Inactive chips & inner input backgrounds
  surfaceBorder: '#DEE4D9',    // Hairline border
  surfaceBorderLight: '#E8ECE4',

  // Text hierarchy
  textPrimary: '#111827',      // Charcoal Onyx
  textSecondary: '#5F6C5D',    // Sage Charcoal Muted
  textTertiary: '#8C988A',     // Neutral grey-green
  textInverse: '#FFFFFF',
  textBrand: '#0B291A',
  textLink: '#123D28',

  // Status & Financial Indicators
  success: '#10B981',          // Mint Emerald (positive / cleared / safe)
  successLight: '#E6F8F0',
  warning: '#C5A869',          // Champagne Gold
  warningLight: '#FAF5E8',
  danger: '#E05252',           // Coral Red (expenses / anomalies)
  dangerLight: '#FDF2F2',
  info: '#123D28',             // Forest Green
  infoLight: '#E8EFE8',

  // Banking category tags (curated palette)
  categoryGrocery: '#123D28',
  categoryElectricity: '#2D5B44',
  categoryGas: '#C5A869',
  categoryWater: '#3A7056',
  categoryTransport: '#0B291A',
  categoryHealth: '#8A4356',
  categoryEducation: '#2C4A3A',
  categoryOther: '#5F6C5D',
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
