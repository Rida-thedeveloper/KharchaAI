import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { ANDROID_SAFE_INSETS, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { ND, PressableScale, hapticError, hapticSuccess, hapticTap } from '../motion';

type ToastKind = 'success' | 'error' | 'info';

interface ToastOptions {
  title: string;
  message?: string;
  kind?: ToastKind;
  celebrate?: boolean;
}

interface FeedbackApi {
  toast: (options: ToastOptions) => void;
  celebrate: () => void;
}

const FeedbackContext = createContext<FeedbackApi>({ toast: () => undefined, celebrate: () => undefined });

export const useFeedback = () => useContext(FeedbackContext);

export const FeedbackProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { colors, gradients } = useTheme();

  const [toast, setToast] = useState<ToastOptions | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, { toValue: 0, duration: 220, useNativeDriver: ND }).start(() => setToast(null));
  }, [toastAnim]);

  // Kept for API compatibility; the professional theme confirms saves with a toast + haptic only.
  const celebrate = useCallback(() => undefined, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast(options);
      toastAnim.setValue(0);
      Animated.spring(toastAnim, { toValue: 1, useNativeDriver: ND, damping: 20, stiffness: 220 }).start();
      if (options.kind === 'error') hapticError();
      else if (options.kind === 'success') hapticSuccess();
      else hapticTap();
      if (options.celebrate) celebrate();
      hideTimer.current = setTimeout(hideToast, options.kind === 'error' ? 4800 : 3200);
    },
    [toastAnim, hideToast, celebrate],
  );

  const api = useMemo(() => ({ toast: showToast, celebrate }), [showToast, celebrate]);

  const kind = toast?.kind ?? 'info';
  const accent = kind === 'success' ? gradients.mint : kind === 'error' ? gradients.coral : gradients.brand;
  const icon = kind === 'success' ? 'checkmark' : kind === 'error' ? 'alert' : 'information';

  return (
    <FeedbackContext.Provider value={api}>
      {children}

      {/* Toast */}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.toastWrap,
            {
              opacity: toastAnim,
              transform: [
                { translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) },
                { scale: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
              ],
            },
          ]}
        >
          <PressableScale
            onPress={hideToast}
            accessibilityRole="alert"
            style={[styles.toast, { backgroundColor: colors.surfaceRaised, borderColor: colors.borderStrong }, shadow('#000', 14, 0.3)]}
          >
            <LinearGradient colors={accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.toastIcon}>
              <Ionicons name={icon} size={18} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toastTitle, { color: colors.text }]} numberOfLines={1}>
                {toast.title}
              </Text>
              {toast.message ? (
                <Text style={[styles.toastMessage, { color: colors.textSecondary }]} numberOfLines={3}>
                  {toast.message}
                </Text>
              ) : null}
            </View>
          </PressableScale>
        </Animated.View>
      )}
    </FeedbackContext.Provider>
  );
};

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    top: ANDROID_SAFE_INSETS.statusBarHeight + 14,
    left: SPACING.base,
    right: SPACING.base,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    paddingRight: SPACING.base,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  toastIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTitle: {
    fontSize: 14.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  toastMessage: {
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
});
