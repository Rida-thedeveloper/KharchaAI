import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import type { BudgetStatus } from '../types/api';

interface StatCardProps {
  totalSpent: number | null;
  budgetStatus: BudgetStatus | null;
  budgetLoading: boolean;
  budgetError: string | null;
}

const money = (amount: number, decimals = 0) => {
  const [whole, fraction] = amount.toFixed(decimals).split('.');
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `Rs. ${decimals ? `${groupedWhole}.${fraction}` : groupedWhole}`;
};

export const StatCard: React.FC<StatCardProps> = ({
  totalSpent,
  budgetStatus,
  budgetLoading,
  budgetError,
}) => {
  const [isAmountVisible, setIsAmountVisible] = useState(true);
  const hasBudget =
    budgetStatus &&
    budgetStatus.overall_status !== 'no_budget' &&
    budgetStatus.overall_status !== 'zero_limit';
  const spentPercent = hasBudget
    ? Math.min(
        100,
        Math.max(0, Math.round(budgetStatus.overall_utilization_percentage))
      )
    : 0;
  const remaining = hasBudget ? Math.max(0, budgetStatus.total_remaining_pkr) : 0;
  const remainingPercent =
    hasBudget && budgetStatus.total_budget_pkr > 0
      ? Math.max(0, Math.round((remaining / budgetStatus.total_budget_pkr) * 100))
      : 100;

  const statusLabel = budgetLoading
    ? 'Loading…'
    : budgetError
    ? 'Budget unavailable'
    : !budgetStatus
    ? 'No budget data'
    : budgetStatus.overall_status === 'no_budget'
    ? 'No budget set'
    : budgetStatus?.overall_status === 'zero_limit'
    ? 'Budget limit is zero'
    : budgetStatus?.overall_status === 'exceeded'
    ? 'Budget exceeded'
    : budgetStatus?.overall_status === 'near_limit'
    ? 'Near budget limit'
    : budgetStatus?.overall_status === 'pacing_fast'
    ? 'Ahead of pace'
    : 'Optimal Pace';

  return (
    <View style={styles.cardShell}>
      <View style={styles.balanceCard}>
        {/* Top Tag Row */}
        <View style={styles.cardTopRow}>
          <View style={styles.tagBadge}>
            <Ionicons name="shield-checkmark" size={12} color="#5E48E8" />
            <Text style={styles.tagBadgeText}>MONTHLY LIQUIDITY CAP</Text>
          </View>
          <View style={styles.daysBadge}>
            <Text style={styles.daysBadgeText}>7 Days Left</Text>
          </View>
        </View>

        {/* Main Balance Display */}
        <View style={styles.balanceLine}>
          <Text style={styles.balanceAmount}>
            {isAmountVisible
              ? totalSpent === null
                ? '—'
                : money(totalSpent)
              : 'Rs. ••••••'}
          </Text>
          {hasBudget ? (
            <Text style={styles.totalBudgetLabel}>
              {' '}
              / {money(budgetStatus.total_budget_pkr)}
            </Text>
          ) : null}
          <TouchableOpacity
            onPress={() => setIsAmountVisible(!isAmountVisible)}
            style={styles.eyeButton}
            accessibilityLabel={isAmountVisible ? 'Hide balance' : 'Show balance'}
          >
            <Ionicons
              name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
              size={16}
              color="#8E94A5"
            />
          </TouchableOpacity>
        </View>

        {/* Available Liquidity Sub-caption */}
        <View style={styles.liquidityRow}>
          <Text style={styles.liquidityText}>
            Available liquidity:{' '}
            <Text style={styles.liquidityValue}>{money(remaining)}</Text> (
            {remainingPercent}% remaining)
          </Text>
        </View>

        {/* Multi-Segment Style Progress Bar */}
        <View style={styles.progressTrackShell}>
          <View style={[styles.progressTrackFill, { width: `${spentPercent}%` }]} />
        </View>

        <View style={styles.cardDivider} />
        <View style={styles.summaryRow}>
          <View style={styles.summaryBlock}>
            <Text style={styles.summaryLabel}>Audit Status</Text>
            <View style={styles.summaryAmountRow}>
              <Ionicons name="checkmark-circle" size={13} color="#5E48E8" />
              <Text style={styles.summaryAmount}>{statusLabel}</Text>
            </View>
          </View>
          <View style={styles.summaryBlockRight}>
            <Text style={styles.summaryLabel}>Total Allocated</Text>
            <Text style={styles.summaryAmount}>
              {hasBudget ? money(budgetStatus.total_budget_pkr) : 'Not configured'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardShell: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.sm,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAFB',
    shadowColor: '#5E48E8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  balanceCard: {
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0EDFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagBadgeText: {
    color: '#5E48E8',
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.5,
  },
  daysBadge: {
    backgroundColor: '#FFF3EE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  daysBadgeText: {
    color: '#FF7043',
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  balanceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 12,
  },
  balanceAmount: {
    color: '#1A1A2E',
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  totalBudgetLabel: {
    color: '#8E94A5',
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  eyeButton: { padding: 4, marginLeft: 2 },
  liquidityRow: { marginTop: 4 },
  liquidityText: { color: '#6B7080', fontSize: 11 },
  liquidityValue: { color: '#5E48E8', fontWeight: TYPOGRAPHY.fontWeights.bold },
  progressTrackShell: {
    height: 6,
    borderRadius: 6,
    backgroundColor: '#F0EFFB',
    overflow: 'hidden',
    marginTop: 14,
  },
  progressTrackFill: {
    height: 6,
    borderRadius: 6,
    backgroundColor: '#5E48E8',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F2F1FA',
    marginTop: 14,
    marginBottom: 12,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryBlock: { flex: 1 },
  summaryBlockRight: { alignItems: 'flex-end' },
  summaryLabel: {
    fontSize: 10,
    color: '#8E94A5',
    marginBottom: 4,
  },
  summaryAmountRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  summaryAmount: {
    color: '#1A1A2E',
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});
