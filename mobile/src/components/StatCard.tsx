import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../theme/tokens';

interface StatCardProps {
  totalSpent: number;
  monthlyBudget: number;
  onOpenScan?: () => void;
  onOpenVoice?: () => void;
  onOpenAddExpense?: () => void;
  onOpenGrocery?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  totalSpent,
  monthlyBudget,
  onOpenScan,
  onOpenVoice,
  onOpenAddExpense,
  onOpenGrocery,
}) => {
  const [isAmountVisible, setIsAmountVisible] = useState(true);

  const remainingBudget = Math.max(0, monthlyBudget - totalSpent);
  const spentPercent = Math.min(100, Math.round((totalSpent / monthlyBudget) * 100));

  return (
    <View style={styles.navyHero}>
      {/* 1. Monthly Total Spent Header */}
      <View style={styles.spendingRow}>
        <Text style={styles.kickerLabel}>Monthly Total Spent</Text>
        <TouchableOpacity
          onPress={() => setIsAmountVisible(!isAmountVisible)}
          activeOpacity={0.7}
          style={styles.eyeBtn}
          accessibilityLabel="Toggle amount visibility"
        >
          <Ionicons
            name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
            size={18}
            color="rgba(255, 255, 255, 0.7)"
          />
        </TouchableOpacity>
      </View>

      {/* 2. Hero Spending Amount */}
      <View style={styles.amountContainer}>
        <Text style={styles.heroAmount}>
          {isAmountVisible ? `Rs. ${totalSpent.toLocaleString()}` : 'Rs. ••••••'}
        </Text>
      </View>

      {/* 3. Budget Limit Progress Bar */}
      <View style={styles.budgetSection}>
        <View style={styles.budgetTopRow}>
          <Text style={styles.budgetLabel}>Total Budget</Text>
          <Text style={styles.budgetValue}>Rs. {monthlyBudget.toLocaleString()}</Text>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${spentPercent}%` }]} />
        </View>

        <View style={styles.budgetBottomRow}>
          <Text style={styles.budgetSubText}>
            Remaining: Rs. {remainingBudget.toLocaleString()}
          </Text>
          <Text style={styles.budgetPercentText}>{spentPercent}% Used</Text>
        </View>
      </View>

      {/* 4. Quick Action Buttons (Circular Buttons sitting on Navy) */}
      <View style={styles.actionsRow}>
        {/* Scan Bill */}
        <TouchableOpacity
          style={styles.actionItem}
          onPress={onOpenScan}
          activeOpacity={0.75}
        >
          <View style={styles.actionCircle}>
            <Ionicons name="camera-outline" size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.actionLabel}>Scan Bill</Text>
        </TouchableOpacity>

        {/* Voice Entry */}
        <TouchableOpacity
          style={styles.actionItem}
          onPress={onOpenVoice}
          activeOpacity={0.75}
        >
          <View style={styles.actionCircle}>
            <Ionicons name="mic-outline" size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.actionLabel}>Voice Entry</Text>
        </TouchableOpacity>

        {/* Add Expense */}
        <TouchableOpacity
          style={styles.actionItem}
          onPress={onOpenAddExpense}
          activeOpacity={0.75}
        >
          <View style={styles.actionCircle}>
            <Ionicons name="add-outline" size={24} color="#FFFFFF" />
          </View>
          <Text style={styles.actionLabel}>Add Expense</Text>
        </TouchableOpacity>

        {/* Grocery Plan */}
        <TouchableOpacity
          style={styles.actionItem}
          onPress={onOpenGrocery}
          activeOpacity={0.75}
        >
          <View style={styles.actionCircle}>
            <Ionicons name="cart-outline" size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.actionLabel}>Grocery Plan</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  navyHero: {
    backgroundColor: COLORS.deepNavy,
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  spendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kickerLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  eyeBtn: {
    padding: 2,
  },
  amountContainer: {
    marginTop: 6,
    marginBottom: SPACING.base,
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  budgetSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 245, 0.12)',
  },
  budgetTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs + 2,
  },
  budgetLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  budgetValue: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  progressTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  budgetBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs + 2,
  },
  budgetSubText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  budgetPercentText: {
    fontSize: 12,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xs,
  },
  actionItem: {
    alignItems: 'center',
    width: 68,
  },
  actionCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 245, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    textAlign: 'center',
  },
});
