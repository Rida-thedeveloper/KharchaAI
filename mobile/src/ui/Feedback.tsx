import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { ANDROID_SAFE_INSETS, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { ND, PressableScale, hapticError, hapticSuccess, hapticTap } from '../motion';
import { FONT } from '../theme/fonts';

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

const CONFETTI_COLORS = ['#8B6CFF', '#2EE6A6', '#FFB84D', '#FF5C7C', '#4CC9F0', '#FF7AC6', '#FFFFFF'];
const PIECES = 42;

interface Piece {
  x: number;
  drift: number;
  rotate: number;
  delay: number;
  size: number;
  color: string;
  round: boolean;
}

export const FeedbackProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { colors, gradients } = useTheme();
  const { width, height } = useWindowDimensions();

  const [toast, setToast] = useState<ToastOptions | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [burst, setBurst] = useState(0);
  const confettiAnim = useRef(new Animated.Value(0)).current;
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }).map((_, index) => ({
        x: (Math.random() - 0.5) * 0.9,
        drift: (Math.random() - 0.5) * 160,
        rotate: (Math.random() - 0.5) * 900,
        delay: Math.random() * 0.15,
        size: 6 + Math.random() * 7,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        round: index % 3 === 0,
      })),
    // regenerate on every burst so it never looks identical
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst],
  );

  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, { toValue: 0, duration: 220, useNativeDriver: ND }).start(() => setToast(null));
  }, [toastAnim]);

  const celebrate = useCallback(() => {
    setBurst((value) => value + 1);
    confettiAnim.setValue(0);
    Animated.timing(confettiAnim, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: ND }).start();
  }, [confettiAnim]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast(options);
      toastAnim.setValue(0);
      Animated.spring(toastAnim, { toValue: 1, useNativeDriver: ND, damping: 14, stiffness: 170 }).start();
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
  const icon = kind === 'success' ? 'checkmark' : kind === 'error' ? 'alert' : 'sparkles';

  return (
    <FeedbackContext.Provider value={api}>
      {children}

      {/* Confetti */}
      {burst > 0 && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {pieces.map((piece, index) => {
            const start = piece.delay;
            const t = confettiAnim.interpolate({ inputRange: [0, start, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
            return (
              <Animated.View
                key={`${burst}-${index}`}
                style={{
                  position: 'absolute',
                  top: height * 0.18,
                  left: width / 2 + piece.x * width * 0.25,
                  width: piece.size,
                  height: piece.round ? piece.size : piece.size * 0.45,
                  borderRadius: piece.round ? piece.size / 2 : 2,
                  backgroundColor: piece.color,
                  opacity: t.interpolate({ inputRange: [0, 0.05, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, piece.x * width * 1.1 + piece.drift] }) },
                    { translateY: t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, -height * 0.12, height * 0.75] }) },
                    { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.rotate}deg`] }) },
                  ],
                }}
              />
            );
          })}
        </View>
      )}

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
    fontFamily: FONT.heavy,
  },
  toastMessage: {
    fontFamily: FONT.regular,
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
});
