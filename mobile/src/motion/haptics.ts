import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const enabled = Platform.OS === 'ios' || Platform.OS === 'android';

/** Light tick for taps, tab switches and chip selection. */
export const hapticTap = () => {
  if (enabled) Haptics.selectionAsync().catch(() => undefined);
};

/** Medium bump for primary buttons and the mic. */
export const hapticPress = () => {
  if (enabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
};

/** Celebration buzz when something is saved. */
export const hapticSuccess = () => {
  if (enabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
};

/** Error buzz paired with the shake animation. */
export const hapticError = () => {
  if (enabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
};
