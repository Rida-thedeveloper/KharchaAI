import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, SPACING, TYPOGRAPHY } from '../theme/tokens';

interface StatCardProps {
  totalSpent: number;
  monthlyBudget: number;
}

const money = (amount: number, decimals = 0) => {
  const [whole, fraction] = amount.toFixed(decimals).split('.');
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `Rs. ${decimals ? `${groupedWhole}.${fraction}` : groupedWhole}`;
};

export const StatCard: React.FC<StatCardProps> = ({ totalSpent, monthlyBudget }) => {
  const [isAmountVisible, setIsAmountVisible] = useState(true);
  const [account, setAccount] = useState<'Main Account' | 'Savings Account'>('Main Account');
  const remainingBudget = Math.max(0, monthlyBudget - totalSpent);
  const spentPercent = monthlyBudget > 0 ? Math.min(100, Math.round((totalSpent / monthlyBudget) * 100)) : 0;
  const balance = Math.max(0, (account === 'Main Account' ? 159062.78 : 48350) + 50420 - totalSpent);
  const income = monthlyBudget;

  return (
    <>
      <View style={styles.cardShell}>
        <LinearGradient
          colors={['#315BEE', '#075BCB', '#17174F']}
          locations={[0, 0.52, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <View pointerEvents="none" style={styles.glowTop} />
          <View pointerEvents="none" style={styles.glowBottom} />
          <View style={styles.cardTopRow}>
            <TouchableOpacity
              style={styles.accountPill}
              onPress={() => setAccount(account === 'Main Account' ? 'Savings Account' : 'Main Account')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Switch account, current account ${account}`}
            >
              <Text style={styles.accountName}>{account}</Text>
              <Ionicons name="chevron-down" size={14} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreButton} onPress={() => setIsAmountVisible(!isAmountVisible)} accessibilityLabel="Hide or show balance">
              <Ionicons name="ellipsis-vertical" size={18} color="rgba(255,255,255,0.9)" />
            </TouchableOpacity>
          </View>

          <Text style={styles.balanceLabel}>Total Balance</Text>
          <View style={styles.balanceLine}>
            <Text style={styles.balanceAmount}>{isAmountVisible ? money(balance, 2) : 'Rs. ••••••'}</Text>
            <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)} style={styles.eyeButton} accessibilityLabel={isAmountVisible ? 'Hide balance' : 'Show balance'}>
              <Ionicons name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'} size={18} color="rgba(255,255,255,0.78)" />
            </TouchableOpacity>
          </View>

          <View style={styles.cardDivider} />
          <View style={styles.summaryRow}>
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryLabel}>Monthly Income</Text>
              <View style={styles.summaryAmountRow}>
                <Text style={styles.summaryAmount}>{isAmountVisible ? money(income) : 'Rs. •••••'}</Text>
                <Text style={styles.positiveTrend}>↗ 5.2%</Text>
              </View>
            </View>
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryLabel}>Monthly Expense</Text>
              <View style={styles.summaryAmountRow}>
                <Text style={styles.summaryAmount}>{isAmountVisible ? money(totalSpent) : 'Rs. •••••'}</Text>
                <Text style={styles.negativeTrend}>↗ 2.6%</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      <View style={styles.budgetCard}>
        <View style={styles.budgetHeader}>
          <View>
            <Text style={styles.budgetTitle}>Monthly Budget</Text>
            <Text style={styles.budgetSubtitle}>{money(totalSpent)} spent of {money(monthlyBudget)}</Text>
          </View>
          <Text style={styles.percentText}>{spentPercent}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${spentPercent}%` }]} />
        </View>
        <View style={styles.budgetFooter}>
          <Text style={styles.mutedText}>Remaining {money(remainingBudget)}</Text>
          <Text style={styles.mutedText}>{spentPercent >= 80 ? 'Almost at limit' : 'On track'}</Text>
        </View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  cardShell: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.sm,
    borderRadius: 22,
    shadowColor: '#102B5C',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.17,
    shadowRadius: 16,
    elevation: 7,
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
    right: -40,
    top: -65,
    width: 190,
    height: 170,
    borderRadius: 90,
    backgroundColor: 'rgba(79, 194, 255, 0.16)',
  },
  glowBottom: {
    position: 'absolute',
    right: 5,
    bottom: -105,
    width: 200,
    height: 185,
    borderRadius: 100,
    backgroundColor: 'rgba(35, 50, 193, 0.22)',
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  accountPill: {
    height: 31,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accountName: { color: '#FFFFFF', fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.medium },
  moreButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  balanceLabel: { color: 'rgba(255,255,255,0.74)', fontSize: 12, marginTop: 12 },
  balanceLine: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 3 },
  balanceAmount: { color: '#FFFFFF', fontSize: 29, lineHeight: 36, letterSpacing: -0.8, fontWeight: TYPOGRAPHY.fontWeights.medium },
  eyeButton: { minWidth: 34, minHeight: 36, justifyContent: 'center', alignItems: 'center' },
  cardDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 12, marginBottom: 12 },
  summaryRow: { flexDirection: 'row' },
  summaryBlock: { flex: 1 },
  summaryLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginBottom: 5 },
  summaryAmountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  summaryAmount: { color: '#FFFFFF', fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  positiveTrend: { color: '#79E3B4', fontSize: 9, fontWeight: TYPOGRAPHY.fontWeights.bold },
  negativeTrend: { color: '#FFAA9C', fontSize: 9, fontWeight: TYPOGRAPHY.fontWeights.bold },
  budgetCard: {
    backgroundColor: COLORS.surfaceCard,
    marginHorizontal: SPACING.base,
    marginTop: 17,
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEF0F5',
  },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  budgetTitle: { color: COLORS.charcoal, fontSize: 14, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  budgetSubtitle: { color: COLORS.charcoalMuted, fontSize: 10, marginTop: 3 },
  percentText: { color: '#5543E8', fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.bold },
  progressTrack: { height: 7, borderRadius: 6, backgroundColor: '#E7E7EC', overflow: 'hidden', marginTop: 12 },
  progressFill: { height: 7, borderRadius: 6, backgroundColor: '#5145F5' },
  budgetFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  mutedText: { color: COLORS.charcoalMuted, fontSize: 10 },
});

