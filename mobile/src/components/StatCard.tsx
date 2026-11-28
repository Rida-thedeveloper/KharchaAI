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
      {/* Top row: Label & Month Badge */}
      <View style={styles.topRow}>
        <View style={styles.labelGroup}>
          <Text style={styles.kicker}>MONTHLY EXPENSE SUMMARY</Text>
          <Text style={styles.periodText}>{monthName}</Text>
        </View>
        <View style={styles.currencyBadge}>
          <Text style={styles.currencyBadgeText}>PKR (روپے)</Text>
        </View>
      </View>

      {/* Main Metric */}
      <View style={styles.amountContainer}>
        <Text style={styles.currencySymbol}>Rs.</Text>
        <Text style={styles.heroAmount}>{totalSpent.toLocaleString()}</Text>
      </View>

      {/* Budget Progress Bar */}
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
          <Text style={styles.progressPercentText}>{spentPercent}% of budget spent</Text>
          <Text style={styles.budgetStatusText}>
            {isBudgetWarning ? 'Slab warning: High' : 'Within normal limits'}
          </Text>
        </View>
      </View>

      {/* Financial Breakdown Grid */}
      <View style={styles.statsDivider} />
      <View style={styles.gridRow}>
        <View style={styles.gridCol}>
          <Text style={styles.gridLabel}>Total Budget</Text>
          <Text style={styles.gridValue}>Rs. {monthlyBudget.toLocaleString()}</Text>
        </View>

        <View style={styles.verticalBorder} />

        <View style={styles.gridCol}>
          <View style={styles.remainingHeader}>
            <Text style={styles.gridLabel}>Remaining</Text>
            <Ionicons
              name={remainingBudget > 0 ? 'checkmark-circle' : 'alert-circle'}
              size={13}
              color={remainingBudget > 0 ? COLORS.success : COLORS.danger}
            />
          </View>
          <Text
            style={[
              styles.gridValue,
              { color: remainingBudget > 0 ? COLORS.success : COLORS.danger },
            ]}
          >
            Rs. {remainingBudget.toLocaleString()}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: COLORS.brandPrimaryDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    borderWidth: 1,
    borderColor: '#065F46',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
  },
  labelGroup: {
    flex: 1,
  },
  kicker: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: '#A7F3D0',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.8,
  },
  periodText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    color: COLORS.textInverse,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 2,
  },
  currencyBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  currencyBadgeText: {
    color: COLORS.brandAccentGoldLight,
    fontSize: TYPOGRAPHY.fontSizes.micro,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: SPACING.xs,
  },
  currencySymbol: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    color: '#6EE7B7',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginRight: SPACING.xs,
  },
  heroAmount: {
    fontSize: TYPOGRAPHY.fontSizes.hero + 2,
    color: COLORS.textInverse,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: -0.5,
  },
  progressSection: {
    marginTop: SPACING.sm,
  },
  progressBarTrack: {
    height: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressNormalFill: {
    backgroundColor: '#34D399',
  },
  progressWarningFill: {
    backgroundColor: COLORS.brandAccentGold,
  },
  progressMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  progressPercentText: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: '#D1FAE5',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  budgetStatusText: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: '#FCD34D',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  statsDivider: {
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
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: '#9CA3AF',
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
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: SPACING.md,
  },
});
