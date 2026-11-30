// KharchaAI design tokens (theme-independent).
// Colours live in ./palette.ts and are read at runtime through useTheme().
import { Platform, StatusBar } from 'react-native';
import { DARK_COLORS } from './palette';

/** @deprecated Read colours from useTheme().colors so dark/light mode works. */
export const COLORS = DARK_COLORS;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const RADIUS = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  xxl: 32,
  full: 9999,
};

export const TYPOGRAPHY = {
  fontSizes: {
    display: 38,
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
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
    black: '900' as const,
  },
};

/** Tabular figures keep animated amounts from jittering while they count. */
export const NUMERIC = { fontVariant: ['tabular-nums' as const] };

export const shadow = (color: string, elevation: number, opacity = 0.18) =>
  Platform.select({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: Math.round(elevation * 0.8) },
      shadowOpacity: opacity,
      shadowRadius: elevation * 1.6,
    },
    android: { elevation },
    default: {
      shadowColor: color,
      shadowOffset: { width: 0, height: Math.round(elevation * 0.8) },
      shadowOpacity: opacity,
      shadowRadius: elevation * 1.6,
    },
  }) as object;

export const ANDROID_SAFE_INSETS = {
  statusBarHeight: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  bottomNavHeight: 76,
  contentPaddingBottom: 120,
};
