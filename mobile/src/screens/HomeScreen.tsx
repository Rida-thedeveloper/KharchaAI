import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatCard } from '../components/StatCard';
import { TransactionRow } from '../components/TransactionRow';
import { Transaction, AIInsight } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

const UPCOMING_BILLS = [
  { name: 'Internet · Nayatel', date: 'Due 02 Dec · 4 days left', amount: 4500, icon: 'wifi-outline' as const, tint: '#3671E8' },
  { name: 'Electricity · K-Electric', date: 'Due 06 Dec · 8 days left', amount: 8400, icon: 'flash' as const, tint: '#EAA928' },
  { name: 'Mobile · Telenor', date: 'Due 10 Dec · 12 days left', amount: 1800, icon: 'phone-portrait-outline' as const, tint: '#E35F58' },
];

interface HomeScreenProps {
  totalSpent: number;
  monthlyBudget: number;
  transactions: Transaction[];
  insights: AIInsight[];
  onOpenScan: () => void;
  onOpenVoice: () => void;
  onOpenGrocery: () => void;
  onOpenInsights: () => void;
  onOpenTransactions: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  totalSpent,
  monthlyBudget,
  transactions,
  insights,
  onOpenScan,
  onOpenVoice,
  onOpenGrocery,
  onOpenInsights,
  onOpenTransactions,
}) => {
  const topInsight = insights[0];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Balance and monthly budget */}
      <StatCard
        totalSpent={totalSpent}
        monthlyBudget={monthlyBudget}
      />

      <View style={styles.billsHeading}>
        <Text style={styles.sectionTitle}>Upcoming Bills</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7} style={styles.viewAllButton}>
          <Text style={styles.seeAllText}>View All</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.royalBlue} />
        </TouchableOpacity>
      </View>
      <View style={styles.billsCard}>
        {UPCOMING_BILLS.map((bill, index) => (
          <TouchableOpacity
            key={bill.name}
            style={[styles.billRow, index < UPCOMING_BILLS.length - 1 && styles.billDivider]}
            onPress={onOpenTransactions}
            activeOpacity={0.72}
          >
            <View style={[styles.billIcon, { backgroundColor: `${bill.tint}15` }]}>
              <Ionicons name={bill.icon} size={17} color={bill.tint} />
            </View>
            <View style={styles.billInfo}>
              <Text style={styles.billName}>{bill.name}</Text>
              <Text style={styles.billDate}>{bill.date}</Text>
            </View>
            <Text style={styles.billAmount}>{`Rs. ${bill.amount.toLocaleString()}`}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenGrocery} activeOpacity={0.75}>
          <Ionicons name="basket-outline" size={17} color={COLORS.royalBlue} />
          <Text style={styles.quickActionText}>Grocery plan</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenScan} activeOpacity={0.75}>
          <Ionicons name="scan-outline" size={17} color={COLORS.royalBlue} />
          <Text style={styles.quickActionText}>Scan a bill</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenVoice} activeOpacity={0.75}>
          <Ionicons name="mic-outline" size={17} color={COLORS.royalBlue} />
          <Text style={styles.quickActionText}>Voice entry</Text>
        </TouchableOpacity>
      </View>

      {/* 3. AI Proactive Alert Banner (Minimal & Clean) */}
      {topInsight && (
        <TouchableOpacity
          style={[styles.insightCard, SHADOWS.subtle]}
          onPress={onOpenInsights}
          activeOpacity={0.8}
        >
          <View style={styles.insightIconBox}>
            <Ionicons name="sparkles" size={18} color={COLORS.royalBlue} />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>{topInsight.title}</Text>
            <Text style={styles.insightDescription} numberOfLines={2}>
              {topInsight.description}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.charcoalLight} />
        </TouchableOpacity>
      )}

      {/* 4. Recent Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>View All ({transactions.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {transactions.slice(0, 5).map((tx) => (
          <TransactionRow key={tx.id} transaction={tx} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom + 12,
    backgroundColor: COLORS.background,
  },
  billsHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    marginTop: 20,
    marginBottom: 9,
  },
  viewAllButton: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 2 },
  billsCard: {
    marginHorizontal: SPACING.base,
    paddingHorizontal: 12,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEF0F5',
  },
  billRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 10 },
  billDivider: { borderBottomWidth: 1, borderBottomColor: '#F0F1F5' },
  billIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  billInfo: { flex: 1 },
  billName: { fontSize: 12, color: COLORS.charcoal, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  billDate: { fontSize: 10, color: COLORS.charcoalLight, marginTop: 3 },
  billAmount: { fontSize: 11, color: COLORS.charcoal, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  quickActions: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, gap: 8 },
  quickAction: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF0F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 5,
  },
  quickActionText: { color: COLORS.charcoal, fontSize: 9, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  seeAllText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.royalBlue,
  },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.royalBlue,
  },
  insightIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.iceBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  insightContent: {
    flex: 1,
    paddingRight: SPACING.xs,
  },
  insightTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  insightDescription: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  transactionsList: {
    paddingHorizontal: SPACING.base,
  },
});

