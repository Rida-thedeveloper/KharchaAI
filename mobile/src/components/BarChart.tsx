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

export const BarChart: React.FC<BarChartProps> = ({ data, maxHeight = 130 }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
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
      {/* Tooltip bubble on selected day matching reference screen 2 */}
      {data[selectedIndex] && (
        <View style={styles.tooltipContainer}>
          <View style={styles.tooltipBubble}>
            <Text style={styles.tooltipTextPrimary}>
              Rs. {data[selectedIndex].expenseAmount.toLocaleString()}
            </Text>
            {data[selectedIndex].budgetAmount ? (
              <Text style={styles.tooltipTextSecondary}>
                Target: Rs. {data[selectedIndex].budgetAmount.toLocaleString()}
              </Text>
            ) : null}
          </View>
        </View>
      )}

      {/* Bars row */}
      <View style={[styles.chartArea, { height: maxHeight }]}>
        {data.map((item, idx) => {
          const isSelected = idx === selectedIndex;
          const expenseHeight = Math.max(
            10,
            (item.expenseAmount / maxExpense) * (maxHeight - 25)
          );
          const targetHeight = item.budgetAmount
            ? Math.max(8, (item.budgetAmount / maxExpense) * (maxHeight - 25))
            : Math.max(8, expenseHeight * 0.75);

          return (
            <TouchableOpacity
              key={idx}
              style={styles.dayColumn}
              activeOpacity={0.8}
              onPress={() => setSelectedIndex(idx)}
            >
              <View style={styles.barsPair}>
                {/* Purple Bar (Primary Expense) */}
                <View
                  style={[
                    styles.bar,
                    {
                      height: expenseHeight,
                      backgroundColor: isSelected ? '#4339F2' : '#736BFA',
                    },
                  ]}
                />
                {/* Orange/Peach Bar (Daily Target) */}
                <View
                  style={[
                    styles.bar,
                    {
                      height: targetHeight,
                      backgroundColor: isSelected ? '#FF9E79' : '#FFC2AB',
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
          <View style={[styles.legendIndicator, { backgroundColor: '#4339F2' }]} />
          <Text style={styles.legendText}>Actual Expenses</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: '#FF9E79' }]} />
          <Text style={styles.legendText}>Target Budget</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
  },
  tooltipContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  tooltipBubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5FB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  tooltipTextPrimary: {
    color: '#FF7043',
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  tooltipTextSecondary: {
    color: '#8E94A5',
    fontSize: 9.5,
    marginTop: 1,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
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
    gap: 4,
  },
  bar: {
    width: 9,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  dayLabel: {
    position: 'absolute',
    bottom: -20,
    fontSize: 10,
    color: '#8E94A5',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  dayLabelActive: {
    color: '#4339F2',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 26,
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
    fontSize: 11,
    color: '#8E94A5',
  },
});
