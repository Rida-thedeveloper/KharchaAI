import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import { NUMERIC, RADIUS, TYPOGRAPHY } from '../theme/tokens';
import { AnimatedNumber, PressableScale } from '../motion';
import { compactMoney, money, pick, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

export interface DonutSegment {
  label: string;
  amount: number;
  color: string;
  percentage: number;
}

interface DonutChartProps {
  segments: DonutSegment[];
  totalAmount?: number;
  size?: number;
  strokeWidth?: number;
  centerLabel?: string;
  showLegend?: boolean;
  language?: AppLanguage;
  /** kept for backwards compatibility */
  showBadges?: boolean;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  totalAmount,
  size = 150,
  strokeWidth = 18,
  centerLabel = 'Total',
  showLegend = true,
  language = 'roman_urdu',
}) => {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const isCompact = windowWidth < 365;
  const chartSize = isCompact ? Math.min(size, 124) : size;
  const ringStroke = isCompact ? Math.min(strokeWidth, 15) : strokeWidth;

  const valid = segments.filter((segment) => segment.amount > 0).sort((a, b) => b.amount - a.amount);
  const sumValid = valid.reduce((sum, segment) => sum + segment.amount, 0);
  const total = totalAmount && totalAmount > 0 ? totalAmount : sumValid;
  const [active, setActive] = useState<number | null>(null);

  const progress = useRef(new Animated.Value(0)).current;
  const key = valid.map((segment) => `${segment.label}:${segment.amount}`).join('|');
  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [key, progress]);

  const radius = (chartSize - ringStroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = valid.length > 1 ? 4 : 0;

  // Give tiny positive slices (1-2%) a minimum visual floor so they stay visible while preserving exact legend %
  const rawFractions = valid.map((segment) => (sumValid > 0 ? segment.amount / sumValid : 0));
  const minVisualFrac = valid.length > 1 ? Math.min(0.035, 0.5 / valid.length) : 1;
  const visualFractions = (() => {
    if (valid.length <= 1) return rawFractions;
    const adjusted = rawFractions.map((f) => Math.max(f, minVisualFrac));
    const totalAdj = adjusted.reduce((acc, v) => acc + v, 0);
    return totalAdj > 0 ? adjusted.map((v) => v / totalAdj) : rawFractions;
  })();

  let cumulative = 0;
  const arcs = valid.map((segment, index) => {
    const fraction = visualFractions[index] ?? 0;
    const start = cumulative;
    cumulative += fraction;
    const length = Math.max(2, fraction * circumference - gap);
    const offset = progress.interpolate({
      inputRange: [start, Math.max(start + 0.0001, cumulative)],
      outputRange: [length, 0],
      extrapolate: 'clamp',
    });
    return { segment, index, start, length, offset };
  });

  const focused = active !== null ? valid[active] : null;

  return (
    <View style={[styles.container, isCompact && { gap: 10 }]}>
      <View style={{ width: chartSize, height: chartSize }}>
        <Svg width={chartSize} height={chartSize}>
          <Circle cx={chartSize / 2} cy={chartSize / 2} r={radius} stroke={colors.surfaceAlt} strokeWidth={ringStroke} fill="none" />
          {arcs.map(({ segment, index, start, length, offset }) => (
            <G key={segment.label} rotation={start * 360 - 90} origin={`${chartSize / 2}, ${chartSize / 2}`}>
              {Platform.OS === 'web' ? (
                <Circle
                  cx={chartSize / 2}
                  cy={chartSize / 2}
                  r={radius}
                  stroke={segment.color}
                  strokeWidth={active === index ? ringStroke + 5 : ringStroke}
                  strokeOpacity={active === null || active === index ? 1 : 0.28}
                  strokeLinecap={valid.length > 1 ? 'butt' : 'round'}
                  fill="none"
                  strokeDasharray={`${length} ${circumference}`}
                  strokeDashoffset={0}
                />
              ) : (
                <AnimatedCircle
                  cx={chartSize / 2}
                  cy={chartSize / 2}
                  r={radius}
                  stroke={segment.color}
                  strokeWidth={active === index ? ringStroke + 5 : ringStroke}
                  strokeOpacity={active === null || active === index ? 1 : 0.28}
                  strokeLinecap={valid.length > 1 ? 'butt' : 'round'}
                  fill="none"
                  strokeDasharray={`${length} ${circumference}`}
                  strokeDashoffset={offset as unknown as number}
                />
              )}
            </G>
          ))}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text style={[styles.centerLabel, { color: colors.textTertiary }]} numberOfLines={1}>
            {focused ? focused.label : centerLabel}
          </Text>
          {focused ? (
            <Text style={[styles.centerValue, NUMERIC, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {compactMoney(focused.amount)}
            </Text>
          ) : (
            <AnimatedNumber value={total} format={compactMoney} style={[styles.centerValue, NUMERIC, { color: colors.text }]} />
          )}
          {focused ? (
            <Text style={[styles.centerPct, { color: focused.color }]}>{Math.round((focused.amount / (total || 1)) * 100)}%</Text>
          ) : null}
        </View>
      </View>

      {showLegend && (
        <View style={styles.legend}>
          {valid.slice(0, 5).map((segment, index) => {
            const pct = total > 0 ? Math.round((segment.amount / total) * 100) : 0;
            return (
              <PressableScale
                key={segment.label}
                onPress={() => setActive((current) => (current === index ? null : index))}
                style={[
                  styles.legendRow,
                  active === index && { backgroundColor: colors.surfaceAlt },
                ]}
              >
                <View style={[styles.legendDot, { backgroundColor: segment.color }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.legendLabel, { color: colors.text }]} numberOfLines={1}>
                    {segment.label}
                  </Text>
                  <Text style={[styles.legendAmount, NUMERIC, { color: colors.textTertiary }]} numberOfLines={1}>
                    {money(segment.amount)}
                  </Text>
                </View>
                <Text style={[styles.legendPct, NUMERIC, { color: segment.color }]}>{pct}%</Text>
              </PressableScale>
            );
          })}
          {valid.length > 5 ? (
            <Text style={[styles.more, { color: colors.textTertiary }]}>
              +{valid.length - 5} {pick(language, 'mazeed', 'more', 'مزید')}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  centerLabel: {
    fontSize: 11,
    fontFamily: FONT.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  centerValue: {
    fontSize: 20,
    fontFamily: FONT.black,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  centerPct: {
    fontSize: 12,
    fontFamily: FONT.heavy,
  },
  legend: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 12.5,
    fontFamily: FONT.bold,
  },
  legendAmount: {
    fontSize: 11,
    fontFamily: FONT.semibold,
    marginTop: 1,
  },
  legendPct: {
    fontSize: 12.5,
    fontFamily: FONT.heavy,
  },
  more: {
    fontSize: 11,
    fontFamily: FONT.semibold,
    paddingLeft: 8,
  },
});
