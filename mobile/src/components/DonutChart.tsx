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
  showBadges?: boolean;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  size = 140,
  strokeWidth = 28,
  showBadges = true,
}) => {
  const validSegments = segments.filter((s) => s.amount > 0 || s.percentage > 0);

  // If one category is 90%+ dominant, give other categories minimum visual slices so all colors are clearly visible
  const hasExtremeDominance =
    validSegments.length > 1 && validSegments.some((s) => s.percentage > 70);

  const normalizedSegments = validSegments.map((s) => {
    let visualPct = s.percentage;
    if (hasExtremeDominance) {
      visualPct = Math.max(16, s.percentage);
    }
    return {
      ...s,
      visualPct,
    };
  });

  const visualTotal = normalizedSegments.reduce((sum, s) => sum + s.visualPct, 0);

  // Build conic-gradient for web and calculate middle angles for badges
  let cumulative = 0;
  const badgePositions: Array<{ x: number; y: number; pct: number }> = [];
  const radius = size / 2 - strokeWidth / 2;
  const center = size / 2;

  const gradientStops = normalizedSegments.map((s) => {
    const slicePct = visualTotal > 0 ? (s.visualPct / visualTotal) * 100 : 0;
    const start = cumulative;
    const mid = start + slicePct / 2;
    cumulative += slicePct;

    // Angle in radians (conic-gradient starts at top: -PI/2)
    const angle = (mid / 100) * 2 * Math.PI - Math.PI / 2;
    const badgeX = center + radius * Math.cos(angle);
    const badgeY = center + radius * Math.sin(angle);
    badgePositions.push({ x: badgeX, y: badgeY, pct: Math.round(s.percentage) });

    return `${s.color} ${start.toFixed(1)}% ${cumulative.toFixed(1)}%`;
  });

  const conicBg =
    gradientStops.length > 0
      ? `conic-gradient(${gradientStops.join(', ')})`
      : 'conic-gradient(#4339F2 0% 40%, #E8CF38 40% 60%, #4ADE80 60% 100%)';

  const innerSize = size - strokeWidth * 2;

  return (
    <View style={styles.container}>
      {/* Donut Ring with Floating Badges */}
      <View style={{ width: size, height: size, position: 'relative' }}>
        <View
          style={[
            styles.outerCircle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              ...(Platform.OS === 'web'
                ? ({ backgroundImage: conicBg } as any)
                : { backgroundColor: '#4339F2' }),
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

        {/* Floating Percentage Badges matching Reference Images 5 & 6 */}
        {showBadges &&
          badgePositions.map((pos, idx) => (
            <View
              key={idx}
              style={[
                styles.badgePill,
                {
                  left: pos.x - 14,
                  top: pos.y - 10,
                },
              ]}
            >
              <Text style={styles.badgePillText}>{pos.pct}%</Text>
            </View>
          ))}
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
    paddingVertical: 12,
  },
  outerCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  innerCircle: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#ECEAFB',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  badgePillText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#1A1A2E',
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
