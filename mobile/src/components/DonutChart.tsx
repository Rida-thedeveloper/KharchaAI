import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { COLORS, TYPOGRAPHY } from '../theme/tokens';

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
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  size = 140,
  strokeWidth = 26,
}) => {
  const validSegments = segments.filter((s) => s.amount > 0 || s.percentage > 0);

  // If only 1 category has spending (e.g. 97%), distribute visually so that other categories
  // don't collapse into invisible 0.5% slivers, while displaying their actual real numbers!
  const hasExtremeDominance =
    validSegments.length > 1 &&
    validSegments.some((s) => s.percentage > 70);

  const normalizedSegments = validSegments.map((s) => {
    let visualPct = s.percentage;
    if (hasExtremeDominance) {
      // Give smaller categories a minimum visual arc (at least 15%) so the chart looks rich and multicolored
      visualPct = Math.max(15, s.percentage);
    }
    return {
      ...s,
      visualPct,
    };
  });

  const visualTotal = normalizedSegments.reduce((sum, s) => sum + s.visualPct, 0);

  // Build conic-gradient for web
  let cumulative = 0;
  const gradientStops = normalizedSegments.map((s) => {
    const slicePct = visualTotal > 0 ? (s.visualPct / visualTotal) * 100 : 0;
    const start = cumulative;
    cumulative += slicePct;
    return `${s.color} ${start.toFixed(1)}% ${cumulative.toFixed(1)}%`;
  });

  const conicBg =
    gradientStops.length > 0
      ? `conic-gradient(${gradientStops.join(', ')})`
      : 'conic-gradient(#5E48E8 0% 40%, #E8CF38 40% 60%, #4ADE80 60% 100%)';

  const innerSize = size - strokeWidth * 2;

  return (
    <View style={styles.container}>
      {/* Donut Ring */}
      <View
        style={[
          styles.outerCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            ...(Platform.OS === 'web'
              ? ({ backgroundImage: conicBg } as any)
              : { backgroundColor: '#5E48E8' }),
          },
        ]}
      >
        {/* White Center Hole */}
        <View
          style={[
            styles.innerCircle,
            {
              width: innerSize,
              height: innerSize,
              borderRadius: innerSize / 2,
            },
          ]}
        />
      </View>

      {/* Legend Column */}
      <View style={styles.legendContainer}>
        {validSegments.slice(0, 4).map((s, idx) => (
          <View key={idx} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <View style={styles.legendTextCol}>
              <Text style={styles.legendLabel} numberOfLines={1}>
                {s.label}
              </Text>
              <Text style={styles.legendAmount}>
                Rs. {s.amount.toLocaleString()} ({Math.round(s.percentage)}%)
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  outerCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#5E48E8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  innerCircle: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendContainer: {
    flex: 1,
    paddingLeft: 18,
    gap: 10,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendTextCol: {
    flex: 1,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  legendAmount: {
    fontSize: 11,
    color: '#8E94A5',
    marginTop: 1,
  },
});
