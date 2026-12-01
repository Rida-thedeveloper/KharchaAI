// Plus Jakarta Sans — bundled so the app looks identical on Android, iOS and web.
// React Native picks a custom font by family name (fontWeight does not switch files
// on Android), so every text style sets one of these families instead of fontWeight.
import { Platform } from 'react-native';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';

export const FONT_ASSETS = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
};

const SANS_FALLBACK = Platform.OS === 'web'
  ? ", 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
  : '';

/**
 * Weight names used across the app → font family.
 * The heavier names are deliberately capped (heavy → Bold, black → ExtraBold) so
 * headings stay crisp rather than blobby.
 */
export const FONT = {
  regular: `PlusJakartaSans_400Regular${SANS_FALLBACK}`,
  medium: `PlusJakartaSans_500Medium${SANS_FALLBACK}`,
  semibold: `PlusJakartaSans_600SemiBold${SANS_FALLBACK}`,
  bold: `PlusJakartaSans_600SemiBold${SANS_FALLBACK}`,
  heavy: `PlusJakartaSans_700Bold${SANS_FALLBACK}`,
  black: `PlusJakartaSans_800ExtraBold${SANS_FALLBACK}`,
} as const;
