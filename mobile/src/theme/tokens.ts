// KharchaAI – Clean Lavender / Purple Design Tokens matching reference design
import { Platform, StatusBar } from 'react-native';

export const COLORS = {
  // Brand Primary – Indigo / Purple Foundation matching reference
  deepNavy: '#4339F2',         // Dominant purple for badges, avatars, active tabs
  deepNavyDark: '#352BC9',
  royalBlue: '#4339F2',        // Primary action color, buttons, highlights
  royalBlueHover: '#352BC9',
  iceBlue: '#F0EDFF',          // Soft purple badge / chip backgrounds
  iceBlueSubtle: '#F7F6FD',    // Subtle tinted surfaces
  charcoal: '#1A1A2E',         // Clean dark text
  charcoalMuted: '#8E94A5',    // Secondary supporting text
  charcoalLight: '#B0B5C4',    // Subtle timestamps & placeholder text
  mutedGold: '#FF9E79',        // Soft peach-orange accent from reference
  mutedGoldLight: '#FFF4EF',   // Soft peach tint
  goldVibrant: '#FFA726',

  // Semantic surfaces
  background: '#F6F6FC',       // Crisp, pale lavender-white
  surfaceCard: '#FFFFFF',      // Pure white card background
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F0EFFB',    // Inner input backgrounds & inactive chips
  surfaceBorder: '#ECEAFB',    // Hairline card borders
  surfaceBorderLight: '#F3F2FD',

  // Text hierarchy
  textPrimary: '#1A1A2E',
  textSecondary: '#8E94A5',
  textTertiary: '#B0B5C4',
  textInverse: '#FFFFFF',
  textBrand: '#4339F2',
  textLink: '#4339F2',

  // Status & Financial Indicators
  success: '#4339F2',          // Indigo-blue (positive / budget)
  successLight: '#F0EDFF',
  warning: '#E8CF38',          // Soft mustard yellow from reference donut
  warningLight: '#FEFCE8',
  danger: '#FF7043',           // Coral / orange expenses
  dangerLight: '#FFF4EF',
  info: '#4339F2',
  infoLight: '#F0EDFF',

  // Category palette (matching reference donut & charts)
  categoryGrocery: '#4339F2',   // Purple (Shopping / Groceries)
  categoryElectricity: '#E8CF38', // Yellow
  categoryGas: '#4ADE80',       // Mint / Green (Coffe)
  categoryWater: '#38BDF8',     // Sky Blue
  categoryTransport: '#FF9E79', // Peach / Orange
  categoryHealth: '#F472B6',    // Pink
  categoryEducation: '#A78BFA', // Soft Violet
  categoryOther: '#8E94A5',     // Slate Grey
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
      shadowColor: '#4339F2',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }),
  card: Platform.select({
    ios: {
      shadowColor: '#4339F2',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#4339F2',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 20,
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
