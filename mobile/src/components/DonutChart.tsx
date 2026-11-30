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
  size = 130,
  strokeWidth = 24,
}) => {
  const validSegments = segments.filter((s) => s.percentage > 0);
  const total = validSegments.reduce((sum, s) => sum + s.percentage, 0);

  // Normalize percentages so they sum to 100%
  const normalizedSegments = validSegments.map((s) => ({
    ...s,
    normalizedPct: total > 0 ? (s.percentage / total) * 100 : 0,
  }));

  // Build conic-gradient string for web
  let cumulative = 0;
  const gradientStops = normalizedSegments.map((s) => {
    const start = cumulative;
    cumulative += s.normalizedPct;
    return `${s.color} ${start}% ${cumulative}%`;
  });
  const conicBg =
    gradientStops.length > 0
      ? `conic-gradient(${gradientStops.join(', ')})`
      : '#E0DCFF';

  const innerSize = size - strokeWidth * 2;

  return (
    <View style={styles.container}>
      {/* Donut Circle */}
      <View
        style={[
          styles.outerCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            ...(Platform.OS === 'web'
              ? ({ backgroundImage: conicBg } as any)
              : { backgroundColor: '#7C4DFF' }),
          },
        ]}
      >
        {/* Inner white circle hole */}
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
        {normalizedSegments.slice(0, 4).map((s, idx) => (
          <View key={idx} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <View style={styles.legendTextCol}>
              <Text style={styles.legendLabel} numberOfLines={1}>
                {s.label}
              </Text>
              <Text style={styles.legendAmount}>
                Rs. {s.amount.toLocaleString()} ({Math.round(s.normalizedPct)}%)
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
    paddingVertical: 12,
  },
  outerCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#7C4DFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  innerCircle: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendContainer: {
    flex: 1,
    paddingLeft: 18,
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendTextCol: {
    flex: 1,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
  },
  legendAmount: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginTop: 1,
  },
});
