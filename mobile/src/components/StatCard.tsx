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
  onOpenVoice?: () => void;
  onOpenScan?: () => void;
  onOpenGrocery?: () => void;
}

const money = (amount: number, decimals = 2) => {
  const [whole, fraction] = amount.toFixed(decimals).split('.');
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `Rs. ${decimals ? `${groupedWhole}.${fraction}` : groupedWhole}`;
};

export const StatCard: React.FC<StatCardProps> = ({
  totalSpent,
  budgetStatus,
  onOpenVoice,
  onOpenScan,
  onOpenGrocery,
}) => {
  const [isAmountVisible, setIsAmountVisible] = useState(true);

  // If budget set, show total budget or remaining; if no budget, show total spend nicely
  const displayAmount = totalSpent !== null ? totalSpent : 0;

  return (
    <View style={styles.container}>
      {/* Top Label & Eye Icon Row */}
      <View style={styles.topRow}>
        <Text style={styles.mainBalanceLabel}>Main balance</Text>
        <TouchableOpacity
          onPress={() => setIsAmountVisible(!isAmountVisible)}
          style={styles.eyeBtn}
          accessibilityLabel="Toggle balance visibility"
        >
          <Ionicons
            name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
            size={18}
            color={COLORS.charcoal}
          />
        </TouchableOpacity>
      </View>

      {/* Hero Large Amount */}
      <Text style={styles.heroAmount}>
        {isAmountVisible ? money(displayAmount) : 'Rs. •••••••'}
      </Text>

      {/* 4 Circular Action Buttons (Matching screen 1: Add, Move, Send, Details) */}
      <View style={styles.actionsRow}>
        {/* 1. Voice Add Expense */}
        <View style={styles.actionItem}>
          <TouchableOpacity
            style={styles.actionCircle}
            onPress={onOpenVoice}
            activeOpacity={0.75}
          >
            <Ionicons name="add" size={22} color={COLORS.charcoal} />
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Add</Text>
        </View>

        {/* 2. Move / Transfer / Rebalance */}
        <View style={styles.actionItem}>
          <TouchableOpacity
            style={styles.actionCircle}
            onPress={onOpenGrocery}
            activeOpacity={0.75}
          >
            <Ionicons name="swap-horizontal" size={20} color={COLORS.charcoal} />
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Move</Text>
        </View>

        {/* 3. Scan Bill */}
        <View style={styles.actionItem}>
          <TouchableOpacity
            style={styles.actionCircle}
            onPress={onOpenScan}
            activeOpacity={0.75}
          >
            <Ionicons name="paper-plane" size={18} color={COLORS.charcoal} />
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Send</Text>
        </View>

        {/* 4. Details */}
        <View style={styles.actionItem}>
          <TouchableOpacity
            style={styles.actionCircle}
            onPress={onOpenGrocery}
            activeOpacity={0.75}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={COLORS.charcoal} />
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Details</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mainBalanceLabel: {
    fontSize: 14,
    color: '#8E949F',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  eyeBtn: {
    padding: 4,
  },
  heroAmount: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: '800',
    color: '#0A0C0E',
    letterSpacing: -0.8,
    marginTop: 4,
    marginBottom: SPACING.base,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 6,
    marginBottom: 4,
  },
  actionItem: {
    alignItems: 'center',
    gap: 6,
  },
  actionCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: '#4B5563',
  },
});


