// KharchaAI Premium Design Tokens
// Adheres to Taste Skill guidelines: high typographic craft, intentional spacing,
// anti-slop neutral surfaces, rich Pakistani Emerald/Forest Green anchor, and warm accents.

import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Anchors
  brandPrimary: '#064E3B',    // Deep Forest Green / Emerald 900
  brandPrimaryDark: '#022C22',// Midnight Green 950
  brandPrimaryMedium: '#047857', // Emerald 700
  brandPrimaryLight: '#10B981',  // Emerald 500
  brandAccentGold: '#D97706', // Warm Amber/Gold for AI accents & highlights
  brandAccentGoldLight: '#FEF3C7', // Amber 100

  // Semantic surfaces
  background: '#F8FAF8',      // Soft tinted off-white / eggshell
  surfaceCard: '#FFFFFF',     // Clean white card surface
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F1F5F2',   // Muted card / chip background
  surfaceBorder: '#E5E9E5',   // Gentle hairline border

  // Text hierarchy
  textPrimary: '#0F172A',     // Slate 900
  textSecondary: '#475569',   // Slate 600
  textTertiary: '#94A3B8',    // Slate 400
  textInverse: '#FFFFFF',
  textBrand: '#064E3B',

  // Status & Feedback
  success: '#059669',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  info: '#0284C7',
  infoLight: '#E0F2FE',

  // Categories
  categoryGrocery: '#059669',
  categoryElectricity: '#D97706',
  categoryGas: '#EA580C',
  categoryWater: '#0284C7',
  categoryTransport: '#6366F1',
  categoryHealth: '#E11D48',
  categoryEducation: '#7C3AED',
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
  xl: 24,
  full: 9999,
};

export const TYPOGRAPHY = {
  fontSizes: {
    hero: 30,
    title1: 24,
    title2: 20,
    title3: 17,
    headline: 16,
    body: 14,
    callout: 13,
    caption: 12,
    micro: 11,
  },
  lineHeights: {
    hero: 36,
    title1: 30,
    title2: 26,
    title3: 22,
    headline: 22,
    body: 20,
    callout: 18,
    caption: 16,
    micro: 14,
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
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }),
  card: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
    },
    android: {
      elevation: 3,
    },
    default: {},
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#064E3B',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.16,
      shadowRadius: 14,
    },
    android: {
      elevation: 8,
    },
    default: {},
  }),
};

export const ANDROID_SAFE_INSETS = {
  statusBarHeight: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  bottomNavHeight: 72,
  contentPaddingBottom: 100, // Guarantees scrollable content never collides with fixed bottom nav
};
