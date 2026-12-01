import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { NUMERIC, RADIUS, TYPOGRAPHY } from '../theme/tokens';
import { ND, PressableScale } from '../motion';
import { compactMoney, money, pick, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

export interface DayBarData {
  dayLabel: string;
  subLabel?: string;
  expenseAmount: number;
  budgetAmount?: number;
  isToday?: boolean;
}

interface BarChartProps {
  data: DayBarData[];
  maxHeight?: number;
  language?: AppLanguage;
}

const Bar: React.FC<{
  height: number;
  index: number;
  selected: boolean;
  over: boolean;
  colors: [string, string];
  overColors: [string, string];
  idle: string;
}> = ({ height, index, selected, over, colors, overColors, idle }) => {
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    grow.setValue(0);
    Animated.spring(grow, { toValue: 1, delay: 120 + index * 70, useNativeDriver: ND, speed: 9, bounciness: 9 }).start();
  }, [height, grow, index]);

  return (
    <Animated.View
      style={{
        height,
        width: '100%',
        transform: [
          { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [height / 2, 0] }) },
          { scaleY: grow },
        ],
      }}
    >
      {selected || over ? (
        <LinearGradient
          colors={over ? overColors : colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.bar, { opacity: selected ? 1 : 0.75 }]}
        />
      ) : (
        <View style={[styles.bar, { backgroundColor: idle }]} />
      )}
    </Animated.View>
  );
};

export const BarChart: React.FC<BarChartProps> = ({ data, maxHeight = 150, language = 'roman_urdu' }) => {
  const { colors, gradients } = useTheme();
  const [selected, setSelected] = useState(() => {
    const todayIndex = data.findIndex((day) => day.isToday);
    return todayIndex >= 0 ? todayIndex : data.length - 1;
  });

  const target = data.find((day) => day.budgetAmount)?.budgetAmount ?? 0;
  const max = Math.max(...data.map((day) => day.expenseAmount), target, 1) * 1.12;
  const chartHeight = maxHeight - 28;
  const targetY = target > 0 ? chartHeight - (target / max) * chartHeight : null;
  const current = data[selected];

  return (
    <View>
      {current && (
        <View style={styles.tooltipRow}>
          <View style={[styles.tooltip, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Text style={[styles.tooltipLabel, { color: colors.textTertiary }]}>{current.subLabel ?? current.dayLabel}</Text>
            <Text style={[styles.tooltipValue, NUMERIC, { color: colors.text }]}>{money(current.expenseAmount)}</Text>
          </View>
          {target > 0 && (
            <View style={[styles.targetBadge, { backgroundColor: current.expenseAmount > target ? colors.coralSoft : colors.mintSoft }]}>
              <Text style={[styles.targetBadgeText, { color: current.expenseAmount > target ? colors.coral : colors.mint }]}>
                {current.expenseAmount > target
                  ? `+${compactMoney(current.expenseAmount - target)} ${pick(language, 'zyada', 'over', 'زائد')}`
                  : `${compactMoney(target - current.expenseAmount)} ${pick(language, 'baqi', 'under', 'باقی')}`}
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={[styles.chart, { height: maxHeight }]}>
        {targetY !== null && (
          <View pointerEvents="none" style={[styles.targetLine, { top: targetY }]}>
            {Array.from({ length: 28 }).map((_, index) => (
              <View key={index} style={[styles.dash, { backgroundColor: colors.saffron }]} />
            ))}
          </View>
        )}
        {data.map((day, index) => {
          const height = Math.max(6, (day.expenseAmount / max) * chartHeight);
          const isSelected = index === selected;
          return (
            <PressableScale
              key={`${day.dayLabel}-${index}`}
              onPress={() => setSelected(index)}
              scaleTo={0.9}
              accessibilityLabel={`${day.subLabel ?? day.dayLabel}: ${money(day.expenseAmount)}`}
              style={styles.column}
            >
              <View style={[styles.barSlot, { height: chartHeight }]}>
                <Bar
                  height={height}
                  index={index}
                  selected={isSelected}
                  over={target > 0 && day.expenseAmount > target}
                  colors={[gradients.brand[1], gradients.brand[0]]}
                  overColors={gradients.coral as [string, string]}
                  idle={colors.surfaceRaised}
                />
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  { color: isSelected ? colors.text : colors.textTertiary },
                  isSelected && { fontFamily: FONT.black },
                ]}
              >
                {day.dayLabel}
              </Text>
              {day.isToday ? <View style={[styles.todayDot, { backgroundColor: colors.mint }]} /> : null}
            </PressableScale>
          );
        })}
      </View>

      {target > 0 && (
        <View style={styles.legend}>
          <View style={[styles.legendDash, { backgroundColor: colors.saffron }]} />
          <Text style={[styles.legendText, { color: colors.textTertiary }]}>
            {pick(language, 'Roz ka target', 'Daily target', 'روزانہ ہدف')} {compactMoney(target)}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tooltipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tooltip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  tooltipLabel: {
    fontSize: 10.5,
    fontFamily: FONT.bold,
  },
  tooltipValue: {
    fontSize: 17,
    fontFamily: FONT.black,
    marginTop: 1,
  },
  targetBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  targetBadgeText: {
    fontSize: 11.5,
    fontFamily: FONT.heavy,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  targetLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    overflow: 'hidden',
    zIndex: 2,
  },
  dash: {
    width: 6,
    height: 2,
    borderRadius: 1,
    opacity: 0.8,
  },
  column: {
    flex: 1,
    alignItems: 'center',
  },
  barSlot: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    flex: 1,
    borderRadius: 10,
  },
  dayLabel: {
    marginTop: 8,
    fontSize: 11,
    fontFamily: FONT.bold,
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 3,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  legendDash: {
    width: 14,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 11,
    fontFamily: FONT.semibold,
  },
});
