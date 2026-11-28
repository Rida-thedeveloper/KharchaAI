import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

interface StatCardProps {
  totalSpent: number;
  monthlyBudget: number;
  monthName?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  totalSpent,
  monthlyBudget,
  monthName = 'November 2026',
}) => {
  const remainingBudget = Math.max(0, monthlyBudget - totalSpent);
  const spentPercent = Math.min(100, Math.round((totalSpent / monthlyBudget) * 100));
  const isBudgetWarning = spentPercent >= 80;

  return (
    <View style={[styles.cardContainer, SHADOWS.card]}>
      {/* Top row: Account identification & Month */}
      <View style={styles.topRow}>
        <View style={styles.accountInfo}>
          <Text style={styles.kicker}>HOUSEHOLD FINANCIAL POSITION</Text>
          <Text style={styles.accountPeriod}>{monthName} • Operating Account</Text>
        </View>
        <View style={styles.currencyBadge}>
          <Text style={styles.currencyBadgeText}>PKR (روپے)</Text>
        </View>
      </View>

      {/* Main Account Metric */}
      <View style={styles.amountContainer}>
        <Text style={styles.currencyPrefix}>Rs.</Text>
        <Text style={styles.heroAmount}>{totalSpent.toLocaleString()}</Text>
        <Text style={styles.currencySuffix}>PKR</Text>
      </View>

      {/* Refined Banking Progress Meter */}
      <View style={styles.progressSection}>
        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${spentPercent}%` },
              isBudgetWarning ? styles.progressWarningFill : styles.progressNormalFill,
            ]}
          />
        </View>
        <View style={styles.progressMetrics}>
          <Text style={styles.progressPercentText}>{spentPercent}% of monthly budget spent</Text>
          <Text style={styles.budgetStatusText}>
            {isBudgetWarning ? 'Slab warning: High usage' : 'Slab protected: Normal'}
          </Text>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Financial Breakdown Grid */}
      <View style={styles.gridRow}>
        <View style={styles.gridCol}>
          <Text style={styles.gridLabel}>Total Budget Ceiling</Text>
          <Text style={styles.gridValue}>Rs. {monthlyBudget.toLocaleString()}</Text>
        </View>

        <View style={styles.verticalBorder} />

        <View style={styles.gridCol}>
          <View style={styles.remainingHeader}>
            <Text style={styles.gridLabel}>Available Balance</Text>
            <Ionicons
              name={remainingBudget > 0 ? 'checkmark-circle' : 'alert-circle'}
              size={12}
              color={remainingBudget > 0 ? COLORS.iceBlue : COLORS.danger}
            />
          </View>
          <Text style={[styles.gridValue, { color: remainingBudget > 0 ? '#FFFFFF' : '#FDA4AF' }]}>
            Rs. {remainingBudget.toLocaleString()}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: -SPACING.sm, // Seamless bridge with navy header
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 245, 0.18)',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xs,
  },
  accountInfo: {
    flex: 1,
  },
  kicker: {
    fontSize: TYPOGRAPHY.fontSizes.nano,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.8,
  },
  accountPeriod: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginTop: 2,
  },
  currencyBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  currencyBadgeText: {
    color: COLORS.iceBlue,
    fontSize: TYPOGRAPHY.fontSizes.nano,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: SPACING.xs,
  },
  currencyPrefix: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginRight: SPACING.xs,
  },
  heroAmount: {
    fontSize: TYPOGRAPHY.fontSizes.hero + 2,
    color: COLORS.textInverse,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: -0.5,
  },
  currencySuffix: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginLeft: 6,
    opacity: 0.7,
  },
  progressSection: {
    marginTop: SPACING.xs,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressNormalFill: {
    backgroundColor: COLORS.royalBlue,
  },
  progressWarningFill: {
    backgroundColor: COLORS.mutedGold,
  },
  progressMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  progressPercentText: {
    fontSize: TYPOGRAPHY.fontSizes.nano + 0.5,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  budgetStatusText: {
    fontSize: TYPOGRAPHY.fontSizes.nano + 0.5,
    color: COLORS.mutedGold,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: SPACING.md,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridCol: {
    flex: 1,
  },
  gridLabel: {
    fontSize: TYPOGRAPHY.fontSizes.nano + 0.5,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginBottom: 2,
  },
  remainingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridValue: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    color: COLORS.textInverse,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  verticalBorder: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: SPACING.md,
  },
});
