import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { ND } from '../motion';
import { FONT } from '../theme/fonts';

interface DialogProps {
  visible: boolean;
  onClose: () => void;
  icon?: React.ReactNode;
  title: string;
  message?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}

/** Centered dialog that pops in with a spring. */
export const Dialog: React.FC<DialogProps> = ({ visible, onClose, icon, title, message, children, actions }) => {
  const { colors } = useTheme();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.spring(progress, { toValue: 1, useNativeDriver: ND, damping: 14, stiffness: 180 }).start();
    } else if (mounted) {
      Animated.timing(progress, { toValue: 0, duration: 160, useNativeDriver: ND }).start(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.backgroundAlt,
              borderColor: colors.border,
              opacity: progress,
              transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
            },
          ]}
        >
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {message ? <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text> : null}
          {children}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  center: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  icon: { marginBottom: SPACING.md },
  title: {
    fontSize: 19,
    fontFamily: FONT.heavy,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  message: {
    fontFamily: FONT.regular,
    marginTop: SPACING.sm,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xl,
    alignSelf: 'stretch',
  },
});
