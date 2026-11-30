import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import Svg, { Circle as SvgCircle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Float, ND, PressableScale } from '../motion';

export * from './Sheet';
export * from './Feedback';
export * from './Dialog';

type IconName = keyof typeof Ionicons.glyphMap;
type Gradient = [string, string, ...string[]];

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */

export const Card: React.FC<{
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  padded?: boolean;
  tone?: 'default' | 'alt' | 'primary' | 'mint' | 'saffron' | 'coral';
}> = ({ style, children, padded = true, tone = 'default' }) => {
  const { colors, isDark } = useTheme();
  const toneBg = {
    default: colors.surface,
    alt: colors.surfaceAlt,
    primary: colors.primarySoft,
    mint: colors.mintSoft,
    saffron: colors.saffronSoft,
    coral: colors.coralSoft,
  }[tone];
  return (
    <View
      style={[
        {
          backgroundColor: toneBg,
          borderRadius: RADIUS.xl,
          borderWidth: 1,
          borderColor: colors.border,
          padding: padded ? SPACING.base : 0,
        },
        !isDark && tone === 'default' && shadow(colors.shadow, 6, 0.07),
        style,
      ]}
    >
      {children}
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* IconBadge — gradient squircle                                              */
/* -------------------------------------------------------------------------- */

export const IconBadge: React.FC<{
  icon: IconName;
  gradient?: Gradient;
  size?: number;
  iconSize?: number;
  color?: string;
  soft?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ icon, gradient, size = 44, iconSize, color = '#FFFFFF', soft = false, style }) => {
  const { gradients } = useTheme();
  const g = gradient ?? gradients.brand;
  const radius = size * 0.34;
  if (soft) {
    return (
      <View
        style={[
          { width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center', backgroundColor: `${g[0]}26` },
          style,
        ]}
      >
        <Ionicons name={icon} size={iconSize ?? size * 0.48} color={g[0]} />
      </View>
    );
  }
  return (
    <LinearGradient
      colors={g}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Ionicons name={icon} size={iconSize ?? size * 0.48} color={color} />
    </LinearGradient>
  );
};

/* -------------------------------------------------------------------------- */
/* GradientButton                                                             */
/* -------------------------------------------------------------------------- */

export const GradientButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  gradient?: Gradient;
  loading?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'solid' | 'ghost' | 'outline';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}> = ({ label, onPress, icon, gradient, loading, disabled, size = 'md', variant = 'solid', style, textStyle, accessibilityLabel }) => {
  const { colors, gradients } = useTheme();
  const g = gradient ?? gradients.brand;
  const height = size === 'lg' ? 56 : size === 'sm' ? 38 : 48;
  const fontSize = size === 'lg' ? 16 : size === 'sm' ? 13 : 15;
  const isDisabled = disabled || loading;

  const content = (
    <View style={[styles.buttonContent, { height, paddingHorizontal: size === 'sm' ? 14 : 20 }]}>
      {loading ? (
        <ActivityIndicator color={variant === 'solid' ? '#FFFFFF' : colors.primary} />
      ) : icon ? (
        <Ionicons name={icon} size={fontSize + 3} color={variant === 'solid' ? '#FFFFFF' : colors.primaryText} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          { fontSize, fontWeight: TYPOGRAPHY.fontWeights.heavy, color: variant === 'solid' ? '#FFFFFF' : colors.primaryText, letterSpacing: 0.2 },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
      disabled={isDisabled}
      haptic="press"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        { borderRadius: height / 2, overflow: 'hidden' },
        variant === 'solid' && shadow(g[0], 10, 0.35),
        variant === 'ghost' && { backgroundColor: colors.primarySoft },
        variant === 'outline' && { borderWidth: 1.5, borderColor: colors.borderStrong },
        style,
      ]}
    >
      {variant === 'solid' ? (
        <LinearGradient colors={g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: height / 2 }}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </PressableScale>
  );
};

/* -------------------------------------------------------------------------- */
/* Chip                                                                       */
/* -------------------------------------------------------------------------- */

export const Chip: React.FC<{
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
  trailing?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, selected = false, onPress, icon, color, trailing, disabled, style }) => {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.93}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? accent : colors.surfaceAlt,
          borderColor: selected ? accent : colors.border,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? '#FFFFFF' : accent} /> : null}
      <Text style={[styles.chipText, { color: selected ? '#FFFFFF' : colors.text }]} numberOfLines={1}>
        {label}
      </Text>
      {trailing ? (
        <View style={[styles.chipTrailing, { backgroundColor: selected ? 'rgba(255,255,255,0.22)' : colors.primarySoft }]}>
          <Text style={[styles.chipTrailingText, { color: selected ? '#FFFFFF' : colors.primaryText }]}>{trailing}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
};

/* -------------------------------------------------------------------------- */
/* SectionHeader                                                              */
/* -------------------------------------------------------------------------- */

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ title, subtitle, actionLabel, onAction, style }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sectionSubtitle, { color: colors.textTertiary }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <PressableScale onPress={onAction} style={[styles.sectionAction, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.sectionActionText, { color: colors.primaryText }]}>{actionLabel}</Text>
          <Ionicons name="arrow-forward" size={13} color={colors.primaryText} />
        </PressableScale>
      ) : null}
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* EmptyState                                                                 */
/* -------------------------------------------------------------------------- */

export const EmptyState: React.FC<{
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  gradient?: Gradient;
  compact?: boolean;
}> = ({ icon, title, message, actionLabel, onAction, gradient, compact }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.empty, compact && { paddingVertical: SPACING.base }]}>
      <Float distance={5}>
        <IconBadge icon={icon} gradient={gradient} size={compact ? 52 : 64} />
      </Float>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <GradientButton label={actionLabel} onPress={onAction} size="sm" style={{ marginTop: SPACING.md }} />
      ) : null}
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* ErrorBanner                                                                */
/* -------------------------------------------------------------------------- */

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void; style?: StyleProp<ViewStyle> }> = ({ message, onRetry, style }) => {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onRetry}
      disabled={!onRetry}
      accessibilityRole={onRetry ? 'button' : 'alert'}
      style={[styles.errorBanner, { backgroundColor: colors.coralSoft, borderColor: `${colors.coral}40` }, style]}
    >
      <Ionicons name="cloud-offline-outline" size={18} color={colors.coral} />
      <Text style={[styles.errorText, { color: colors.coral }]}>{message}</Text>
      {onRetry ? (
        <View style={[styles.retryPill, { backgroundColor: colors.coral }]}>
          <Ionicons name="refresh" size={12} color="#FFFFFF" />
          <Text style={styles.retryPillText}>Retry</Text>
        </View>
      ) : null}
    </PressableScale>
  );
};

/* -------------------------------------------------------------------------- */
/* TextField — themed input with animated focus glow                          */
/* -------------------------------------------------------------------------- */

export const TextField: React.FC<TextInputProps & {
  label?: string;
  icon?: IconName;
  prefix?: string;
  containerStyle?: StyleProp<ViewStyle>;
  big?: boolean;
}> = ({ label, icon, prefix, containerStyle, big, style, onFocus, onBlur, ...inputProps }) => {
  const { colors } = useTheme();
  const focus = useRef(new Animated.Value(0)).current;
  const [focused, setFocused] = useState(false);
  const animate = (to: number) => Animated.timing(focus, { toValue: to, duration: 180, useNativeDriver: false }).start();

  return (
    <View style={[{ marginBottom: SPACING.md }, containerStyle]}>
      {label ? <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text> : null}
      <Animated.View
        style={[
          styles.fieldBox,
          big && { minHeight: 64 },
          {
            backgroundColor: colors.inputBackground,
            borderColor: focus.interpolate({ inputRange: [0, 1], outputRange: [colors.border, colors.primary] }),
          },
          focused && shadow(colors.primary, 6, 0.25),
        ]}
      >
        {icon ? <Ionicons name={icon} size={17} color={focused ? colors.primary : colors.textTertiary} /> : null}
        {prefix ? <Text style={[styles.fieldPrefix, big && { fontSize: 22 }, { color: colors.textSecondary }]}>{prefix}</Text> : null}
        <TextInput
          placeholderTextColor={colors.placeholder}
          {...inputProps}
          onFocus={(event) => {
            setFocused(true);
            animate(1);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            animate(0);
            onBlur?.(event);
          }}
          style={[
            styles.fieldInput,
            { color: colors.text },
            big && { fontSize: 28, fontWeight: TYPOGRAPHY.fontWeights.heavy },
            inputProps.multiline && { minHeight: 72, textAlignVertical: 'top', paddingTop: 12 },
            style,
          ]}
        />
      </Animated.View>
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* AmbientBackground — soft aurora glows behind every screen                  */
/* -------------------------------------------------------------------------- */

const Glow: React.FC<{ color: string; size: number; id: string }> = ({ color, size, id }) => (
  <Svg width={size} height={size}>
    <Defs>
      <RadialGradient id={id} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={color} stopOpacity={1} />
        <Stop offset="1" stopColor={color} stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <SvgCircle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
  </Svg>
);

export const AmbientBackground: React.FC = () => {
  const { gradients } = useTheme();
  const drift = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 9000, useNativeDriver: ND }),
        Animated.timing(drift, { toValue: 0, duration: 9000, useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={gradients.screen} style={StyleSheet.absoluteFill} />
      <Animated.View
        style={[
          styles.glow,
          {
            top: -120,
            right: -110,
            transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }],
          },
        ]}
      >
        <Glow color={gradients.glowA} size={420} id="glowA" />
      </Animated.View>
      <Animated.View
        style={[
          styles.glow,
          {
            top: 260,
            left: -170,
            transform: [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }],
          },
        ]}
      >
        <Glow color={gradients.glowB} size={420} id="glowB" />
      </Animated.View>
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* Pill / tag                                                                 */
/* -------------------------------------------------------------------------- */

export const Tag: React.FC<{ label: string; color: string; icon?: IconName; style?: StyleProp<ViewStyle> }> = ({ label, color, icon, style }) => (
  <View style={[styles.tag, { backgroundColor: `${color}22` }, style]}>
    {icon ? <Ionicons name={icon} size={11} color={color} /> : null}
    <Text style={[styles.tagText, { color }]}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  chipTrailing: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
  },
  chipTrailingText: {
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  sectionActionText: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    gap: 6,
  },
  emptyTitle: {
    marginTop: SPACING.md,
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  retryPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    marginBottom: 7,
    marginLeft: 4,
    letterSpacing: 0.2,
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  fieldPrefix: {
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  fieldInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    paddingVertical: 10,
    minWidth: 0,
    outlineStyle: 'none',
  } as unknown as TextStyle,
  glow: {
    position: 'absolute',
    width: 420,
    height: 420,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: 0.3,
  },
});
