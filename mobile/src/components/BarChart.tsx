import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS, TYPOGRAPHY } from '../theme/tokens';

export interface DayBarData {
  dayLabel: string;
  subLabel?: string;
  expenseAmount: number;
  budgetAmount?: number;
}

interface BarChartProps {
  data: DayBarData[];
  maxHeight?: number;
}

export const BarChart: React.FC<BarChartProps> = ({ data, maxHeight = 120 }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    // Default to the day with highest expense or the last day
    if (!data.length) return 0;
    let maxIdx = 0;
    let maxVal = -1;
    data.forEach((d, idx) => {
      if (d.expenseAmount > maxVal) {
        maxVal = d.expenseAmount;
        maxIdx = idx;
      }
    });
    return maxIdx;
  });

  const maxExpense = Math.max(
    ...data.map((d) => Math.max(d.expenseAmount, d.budgetAmount || 0)),
    1000
  );

  return (
    <View style={styles.container}>
      {/* Tooltip on selected day */}
      {data[selectedIndex] && (
        <View style={styles.tooltipContainer}>
          <View style={styles.tooltipBubble}>
            <Text style={styles.tooltipText}>
              Rs. {data[selectedIndex].expenseAmount.toLocaleString()}
            </Text>
            {data[selectedIndex].subLabel && (
              <Text style={styles.tooltipSubText}>
                {data[selectedIndex].subLabel}
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Bars row */}
      <View style={[styles.chartArea, { height: maxHeight }]}>
        {data.map((item, idx) => {
          const isSelected = idx === selectedIndex;
          const expenseHeight = Math.max(
            8,
            (item.expenseAmount / maxExpense) * (maxHeight - 20)
          );
          const secondaryHeight = item.budgetAmount
            ? Math.max(6, (item.budgetAmount / maxExpense) * (maxHeight - 20))
            : Math.max(6, expenseHeight * 0.65);

          return (
            <TouchableOpacity
              key={idx}
              style={styles.dayColumn}
              activeOpacity={0.8}
              onPress={() => setSelectedIndex(idx)}
            >
              <View style={styles.barsPair}>
                {/* Indigo/Purple bar */}
                <View
                  style={[
                    styles.bar,
                    {
                      height: expenseHeight,
                      backgroundColor: isSelected ? '#7C4DFF' : '#9E82FF',
                    },
                  ]}
                />
                {/* Orange bar */}
                <View
                  style={[
                    styles.bar,
                    {
                      height: secondaryHeight,
                      backgroundColor: isSelected ? '#FF7043' : '#FFB299',
                    },
                  ]}
                />
              </View>
              {/* Day Label */}
              <Text
                style={[
                  styles.dayLabel,
                  isSelected && styles.dayLabelActive,
                ]}
              >
                {item.dayLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Legend below chart */}
      <View style={styles.chartLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: '#7C4DFF' }]} />
          <Text style={styles.legendText}>Actual Expenses</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: '#FF7043' }]} />
          <Text style={styles.legendText}>Daily Target</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 10,
  },
  tooltipContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  tooltipBubble: {
    backgroundColor: '#1A1A2E',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  tooltipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  tooltipSubText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 9.5,
    textAlign: 'center',
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingBottom: 22,
  },
  dayColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  bar: {
    width: 8,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  dayLabel: {
    position: 'absolute',
    bottom: -20,
    fontSize: 10,
    color: COLORS.charcoalMuted,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  dayLabelActive: {
    color: '#7C4DFF',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 24,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10.5,
    color: COLORS.charcoalMuted,
  },
});
