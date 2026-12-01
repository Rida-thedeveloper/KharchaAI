import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { hapticPress, hapticTap } from './haptics';

export * from './haptics';

/** The native driver is unavailable on web; fall back to JS-driven animation there. */
export const ND = Platform.OS !== 'web';

/* -------------------------------------------------------------------------- */
/* FadeIn — staggered entrance used for cards and list rows                   */
/* -------------------------------------------------------------------------- */

interface FadeInProps {
  delay?: number;
  duration?: number;
  from?: 'up' | 'down' | 'left' | 'right' | 'scale' | 'none';
  distance?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const FadeIn: React.FC<FadeInProps> = ({
  delay = 0,
  duration = 420,
  from = 'up',
  distance = 18,
  style,
  children,
}) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: ND,
    }).start();
  }, [progress, delay, duration]);

  const transform: any[] = [];
  if (from === 'up' || from === 'down') {
    transform.push({
      translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from === 'up' ? distance : -distance, 0] }),
    });
  } else if (from === 'left' || from === 'right') {
    transform.push({
      translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [from === 'left' ? -distance : distance, 0] }),
    });
  } else if (from === 'scale') {
    transform.push({ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) });
  }

  return <Animated.View style={[style, { opacity: progress, transform }]}>{children}</Animated.View>;
};

/** Delay helper for staggered lists. */
export const stagger = (index: number, base = 60, step = 55, cap = 10) => base + Math.min(index, cap) * step;

/* -------------------------------------------------------------------------- */
/* PressableScale — springy press feedback with optional haptics              */
/* -------------------------------------------------------------------------- */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  scaleTo?: number;
  haptic?: 'tap' | 'press' | 'none';
  dimWhenDisabled?: boolean;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  style,
  children,
  scaleTo = 0.96,
  haptic = 'tap',
  dimWhenDisabled = true,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  const animateTo = (value: number) =>
    Animated.spring(scale, { toValue: value, useNativeDriver: ND, speed: 40, bounciness: value === 1 ? 10 : 0 }).start();

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      style={[styles.noOutline, style, { transform: [{ scale }] }, disabled && dimWhenDisabled && styles.disabled]}
      onPressIn={(event: any) => {
        animateTo(scaleTo);
        onPressIn?.(event);
      }}
      onPressOut={(event: any) => {
        animateTo(1);
        onPressOut?.(event);
      }}
      onPress={(event: any) => {
        if (haptic === 'tap') hapticTap();
        if (haptic === 'press') hapticPress();
        onPress?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
};

/* -------------------------------------------------------------------------- */
/* AnimatedNumber — counts up to a value                                      */
/* -------------------------------------------------------------------------- */

interface AnimatedNumberProps {
  value: number;
  format?: (value: number) => string;
  duration?: number;
  delay?: number;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

export const formatRupees = (value: number) => `Rs ${Math.round(value).toLocaleString('en-PK')}`;

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format = formatRupees,
  duration = 900,
  delay = 0,
  style,
  numberOfLines = 1,
}) => {
  const animated = useRef(new Animated.Value(0)).current;
  const lastValue = useRef(0);
  const [display, setDisplay] = useState(() => format(0));

  useEffect(() => {
    const id = animated.addListener(({ value: v }) => setDisplay(format(v)));
    animated.setValue(lastValue.current);
    Animated.timing(animated, {
      toValue: value,
      duration,
      delay,
      easing: Easing.out(Easing.exp),
      useNativeDriver: false,
    }).start(() => setDisplay(format(value)));
    lastValue.current = value;
    return () => animated.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Text style={style} numberOfLines={numberOfLines} adjustsFontSizeToFit>
      {display}
    </Text>
  );
};

/* -------------------------------------------------------------------------- */
/* AnimatedProgressBar — gradient fill that grows in                          */
/* -------------------------------------------------------------------------- */

interface ProgressBarProps {
  progress: number; // 0..1 (values above 1 are clamped)
  colors: [string, string, ...string[]];
  trackColor: string;
  height?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

export const AnimatedProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  colors,
  trackColor,
  height = 10,
  delay = 150,
  style,
}) => {
  const width = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(width, {
      toValue: Math.max(0, Math.min(1, progress)),
      duration: 1100,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, delay, width]);

  return (
    <View style={[{ height, borderRadius: height, backgroundColor: trackColor, overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          height: '100%',
          borderRadius: height,
          overflow: 'hidden',
          width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      >
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* ProgressRing — animated SVG ring                                           */
/* -------------------------------------------------------------------------- */

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
  size: number;
  strokeWidth: number;
  progress: number; // 0..1
  colors: [string, string];
  trackColor: string;
  delay?: number;
  children?: React.ReactNode;
}

let ringId = 0;

export const ProgressRing: React.FC<ProgressRingProps> = ({
  size,
  strokeWidth,
  progress,
  colors,
  trackColor,
  delay = 200,
  children,
}) => {
  const idRef = useRef(`ring-${++ringId}`);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animated, {
      toValue: Math.max(0, Math.min(1, progress)),
      duration: 1200,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, delay, animated]);

  const dashOffset = animated.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={idRef.current} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
        {Platform.OS === 'web' ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${idRef.current})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - Math.max(0, Math.min(1, progress)))}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${idRef.current})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset as unknown as number}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* Loops: Skeleton, PulseRings, Float, TypingDots, Waveform, ScanLine         */
/* -------------------------------------------------------------------------- */

const useLoop = (duration: number, enabled = true, easing = Easing.inOut(Easing.ease)) => {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) {
      value.stopAnimation();
      value.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: ND }),
    );
    loop.start();
    return () => loop.stop();
  }, [value, duration, enabled, easing]);
  return value;
};

export const Skeleton: React.FC<{ width?: number | `${number}%`; height: number; radius?: number; color: string; style?: StyleProp<ViewStyle> }> = ({
  width = '100%',
  height,
  radius = 12,
  color,
  style,
}) => {
  const loop = useLoop(1100);
  const opacity = loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 0.8, 0.35] });
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: color, opacity }, style]} />;
};

export const PulseRings: React.FC<{ size: number; color: string; active?: boolean; rings?: number }> = ({
  size,
  color,
  active = true,
  rings = 3,
}) => {
  const loop = useLoop(2200, active, Easing.out(Easing.quad));
  if (!active) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      {Array.from({ length: rings }).map((_, index) => {
        const offset = index / rings;
        const phase = Animated.modulo(Animated.add(loop, offset), 1);
        return (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: color,
              opacity: phase.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
              transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
            }}
          />
        );
      })}
    </View>
  );
};

export const Float: React.FC<{ distance?: number; duration?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode }> = ({
  distance = 6,
  duration = 2600,
  style,
  children,
}) => {
  const loop = useLoop(duration);
  const translateY = loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -distance, 0] });
  return <Animated.View style={[style, { transform: [{ translateY }] }]}>{children}</Animated.View>;
};

export const Breathe: React.FC<{ min?: number; max?: number; duration?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode }> = ({
  min = 0.94,
  max = 1.06,
  duration = 2400,
  style,
  children,
}) => {
  const loop = useLoop(duration);
  const scale = loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [min, max, min] });
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
};

export const TypingDots: React.FC<{ color: string; size?: number }> = ({ color, size = 7 }) => {
  const loop = useLoop(1200, true, Easing.linear);
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.7, alignItems: 'center' }}>
      {[0, 1, 2].map((index) => {
        const phase = Animated.modulo(Animated.add(loop, 1 - index * 0.18), 1);
        return (
          <Animated.View
            key={index}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: phase.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0.3, 1, 0.3, 0.3] }),
              transform: [{ translateY: phase.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0, -size * 0.6, 0, 0] }) }],
            }}
          />
        );
      })}
    </View>
  );
};

const WAVE_PATTERN = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.85, 0.4, 0.7, 0.95, 0.5, 0.65, 0.3, 0.8, 0.45, 0.6, 0.35];

export const Waveform: React.FC<{ colors: [string, string]; active: boolean; height?: number; bars?: number }> = ({
  colors,
  active,
  height = 36,
  bars = 18,
}) => {
  const loop = useLoop(900, active, Easing.linear);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height }}>
      {Array.from({ length: bars }).map((_, index) => {
        const base = WAVE_PATTERN[index % WAVE_PATTERN.length];
        const phase = Animated.modulo(Animated.add(loop, (index % 6) / 6), 1);
        const scaleY = active
          ? phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [base * 0.45, base, base * 0.45] })
          : base * 0.35;
        return (
          <Animated.View
            key={index}
            style={{
              width: 4,
              height,
              borderRadius: 2,
              backgroundColor: index % 2 === 0 ? colors[0] : colors[1],
              transform: [{ scaleY: scaleY as any }],
            }}
          />
        );
      })}
    </View>
  );
};

export const ScanLine: React.FC<{ height: number; color: string; active?: boolean }> = ({ height, color, active = true }) => {
  const loop = useLoop(2000, active);
  if (!active) return null;
  const translateY = loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, height - 4, 0] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14, top: 0, transform: [{ translateY }] }}>
      <LinearGradient
        colors={['transparent', color, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ height: 3, borderRadius: 2 }}
      />
      <LinearGradient colors={[`${color}55`, 'transparent']} style={{ height: 26 }} />
    </Animated.View>
  );
};

/* -------------------------------------------------------------------------- */
/* Shake — call ref.current?.shake() on validation errors                     */
/* -------------------------------------------------------------------------- */

export function useShake() {
  const value = useRef(new Animated.Value(0)).current;
  const shake = () => {
    value.setValue(0);
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((toValue) =>
        Animated.timing(value, { toValue, duration: 55, useNativeDriver: ND }),
      ),
    ).start();
  };
  return { shake, style: { transform: [{ translateX: value }] } };
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.5 },
  // Touch UI: hide the browser's click outline on the web build.
  noOutline: Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as ViewStyle) : {},
});
