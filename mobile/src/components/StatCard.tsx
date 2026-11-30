import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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

export const StatCard: React.FC<StatCardProps> = ({ totalSpent, budgetStatus, budgetLoading, budgetError }) => {
  const [isAmountVisible, setIsAmountVisible] = useState(true);
  const hasBudget = budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';
  const spentPercent = hasBudget ? Math.min(100, Math.max(0, Math.round(budgetStatus.overall_utilization_percentage))) : 0;
  const remaining = hasBudget ? Math.max(0, budgetStatus.total_remaining_pkr) : 0;
  const remainingPercent = hasBudget && budgetStatus.total_budget_pkr > 0 
    ? Math.max(0, Math.round((remaining / budgetStatus.total_budget_pkr) * 100))
    : 100;
  
  const statusLabel = budgetLoading ? 'Loading…' : budgetError ? 'Budget unavailable' : !budgetStatus ? 'No budget data' :
    budgetStatus.overall_status === 'no_budget' ? 'No budget set' :
    budgetStatus?.overall_status === 'zero_limit' ? 'Budget limit is zero' :
    budgetStatus?.overall_status === 'exceeded' ? 'Budget exceeded' :
    budgetStatus?.overall_status === 'near_limit' ? 'Near budget limit' :
    budgetStatus?.overall_status === 'pacing_fast' ? 'Ahead of pace' : 'Optimal Pace';

  return (
    <>
      <View style={styles.cardShell}>
        <LinearGradient
          colors={['#0F3A24', '#0A2518', '#06170F']}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <View pointerEvents="none" style={styles.glowTop} />
          <View pointerEvents="none" style={styles.glowBottom} />
          
          {/* Top Tag Row */}
          <View style={styles.cardTopRow}>
            <View style={styles.tagBadge}>
              <Ionicons name="shield-checkmark" size={13} color={COLORS.mutedGold} />
              <Text style={styles.tagBadgeText}>MONTHLY LIQUIDITY CAP</Text>
            </View>
            <View style={styles.daysBadge}>
              <Text style={styles.daysBadgeText}>7 Days Left</Text>
            </View>
          </View>

          {/* Main Balance Display */}
          <View style={styles.balanceLine}>
            <Text style={styles.balanceAmount}>
              {isAmountVisible ? (totalSpent === null ? '—' : money(totalSpent)) : 'Rs. ••••••'}
            </Text>
            {hasBudget ? (
              <Text style={styles.totalBudgetLabel}> / {money(budgetStatus.total_budget_pkr)}</Text>
            ) : null}
            <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)} style={styles.eyeButton} accessibilityLabel={isAmountVisible ? 'Hide balance' : 'Show balance'}>
              <Ionicons name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'} size={16} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
          </View>

          {/* Available Liquidity Sub-caption */}
          <View style={styles.liquidityRow}>
            <Text style={styles.liquidityText}>
              Available liquidity: <Text style={styles.liquidityValue}>{money(remaining)}</Text> ({remainingPercent}% remaining)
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
                <Ionicons name="checkmark-circle" size={13} color="#34D399" />
                <Text style={styles.summaryAmount}>{statusLabel}</Text>
              </View>
            </View>
            <View style={styles.summaryBlockRight}>
              <Text style={styles.summaryLabel}>Total Allocated</Text>
              <Text style={styles.summaryAmount}>{hasBudget ? money(budgetStatus.total_budget_pkr) : 'Not configured'}</Text>
            </View>
          </View>
        </LinearGradient>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  cardShell: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.sm,
    borderRadius: 22,
    shadowColor: '#071C11',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
  balanceCard: {
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  glowTop: {
    position: 'absolute',
    right: -30,
    top: -55,
    width: 180,
    height: 160,
    borderRadius: 90,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
  },
  glowBottom: {
    position: 'absolute',
    left: -20,
    bottom: -80,
    width: 180,
    height: 160,
    borderRadius: 90,
    backgroundColor: 'rgba(197, 168, 105, 0.08)',
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagBadgeText: {
    color: '#E3BE6A',
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.5,
  },
  daysBadge: {
    backgroundColor: 'rgba(52, 211, 153, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  daysBadgeText: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  balanceLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 14 },
  balanceAmount: { color: '#FFFFFF', fontSize: 28, lineHeight: 34, letterSpacing: -0.6, fontWeight: TYPOGRAPHY.fontWeights.heavy },
  totalBudgetLabel: { color: 'rgba(255, 255, 255, 0.55)', fontSize: 14, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  eyeButton: { padding: 4, marginLeft: 2 },
  liquidityRow: { marginTop: 4 },
  liquidityText: { color: 'rgba(255, 255, 255, 0.72)', fontSize: 11 },
  liquidityValue: { color: '#34D399', fontWeight: TYPOGRAPHY.fontWeights.bold },
  progressTrackShell: {
    height: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    marginTop: 14,
  },
  progressTrackFill: {
    height: 6,
    borderRadius: 6,
    backgroundColor: '#34D399',
  },
  cardDivider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.12)', marginTop: 14, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryBlock: { flex: 1 },
  summaryBlockRight: { alignItems: 'flex-end' },
  summaryLabel: { fontSize: 10, color: 'rgba(255, 255, 255, 0.65)', marginBottom: 4 },
  summaryAmountRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  summaryAmount: { color: '#FFFFFF', fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.bold },
});

