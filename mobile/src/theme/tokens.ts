// KharchaAI Modern Minimalist Design Tokens (White & Vibrant Categorical Folders)
// Design Reference Theme:
// - Background: Crisp Ultra-Clean Light Grey/White (#F7F8FA / #FFFFFF)
// - Text: Deep Pitch Black / Charcoal (#000000 / #111827)
// - Pill Nav & Primary Buttons: Deep Matte Black (#111315 / #1C1E22)
// - Folder Colors:
//   * Purple: #7C4DFF / #8E54E9 (Groceries)
//   * Vivid Blue: #0088FF / #2196F3 (Transport)
//   * Emerald Green: #00C853 / #10B981 (Entertainment)
//   * Radiant Orange: #FF6D00 / #FF7A00 (Rent & Utilities)

import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Foundation
  deepNavy: '#111315',         // Matte Black for pills, primary actions, floating nav
  deepNavyDark: '#0A0A0C',
  royalBlue: '#111315',        // Primary text/button actions
  royalBlueHover: '#2A2D32',
  iceBlue: '#F0F2F6',          // Soft badge/button background
  iceBlueSubtle: '#F7F8FA',    // Clean subtle background
  charcoal: '#111827',         // Pure deep dark text
  charcoalMuted: '#6B7280',    // Secondary subtext
  charcoalLight: '#9CA3AF',    // Placeholder & faint text
  mutedGold: '#FF7A00',
  mutedGoldLight: '#FFF7ED',
  goldVibrant: '#FFB800',

  // Semantic surfaces
  background: '#F8F9FB',       // Crisp bright clean backdrop
  surfaceCard: '#FFFFFF',      // Pure white card surfaces
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F2F4F7',    // Input backgrounds and circle action buttons
  surfaceBorder: '#E5E7EB',    // Minimal clean border
  surfaceBorderLight: '#F3F4F6',

  // Text hierarchy
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  textInverse: '#FFFFFF',
  textBrand: '#111315',
  textLink: '#0088FF',

  // Status & Financial Indicators
  success: '#00C853',          // Fresh green
  successLight: '#E8F5E9',
  warning: '#FF7A00',          // Radiant orange
  warningLight: '#FFF3E0',
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  info: '#0088FF',             // Bright cyan blue
  infoLight: '#E3F2FD',

  // Vibrant Folder Theme Colors (as seen in reference design)
  folderPurple: '#8050FF',
  folderPurpleTab: '#6C38F8',
  folderBlue: '#0084FF',
  folderBlueTab: '#0070E0',
  folderGreen: '#00C853',
  folderGreenTab: '#00A844',
  folderOrange: '#FF6F00',
  folderOrangeTab: '#E65D00',

  // Banking category tags
  categoryGrocery: '#8050FF',
  categoryElectricity: '#FF6F00',
  categoryGas: '#FF9100',
  categoryWater: '#0084FF',
  categoryTransport: '#0084FF',
  categoryHealth: '#E91E63',
  categoryEducation: '#00C853',
  categoryOther: '#6B7280',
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
