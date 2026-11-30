import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatCard } from '../components/StatCard';
import { DonutChart, DonutSegment } from '../components/DonutChart';
import { TransactionRow } from '../components/TransactionRow';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';
import type { MonthlyExpenseSummary, BudgetStatus } from '../types/api';

interface HomeScreenProps {
  summary: MonthlyExpenseSummary | null;
  budgetStatus: BudgetStatus | null;
  budgetStatusError: string | null;
  transactions: Transaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenScan: () => void;
  onOpenVoice: () => void;
  onOpenGrocery: () => void;
  onOpenTransactions: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  summary,
  budgetStatus,
  budgetStatusError,
  transactions,
  loading,
  error,
  onRetry,
  onOpenScan,
  onOpenVoice,
  onOpenGrocery,
  onOpenTransactions,
}) => {
  const totalSpent = summary?.total_expense_pkr ?? null;

  // Category palette for donut chart
  const categoryColors: Record<string, string> = {
    Groceries: '#7C4DFF',
    Electricity: '#E8D44D',
    'Fuel & Transport': '#4CAF50',
    Healthcare: '#FF7043',
    Education: '#00BCD4',
    Shopping: '#E91E63',
    Other: '#9EA3B2',
  };

  const donutSegments: DonutSegment[] =
    summary && summary.category_breakdown && Object.keys(summary.category_breakdown).length > 0
      ? Object.entries(summary.category_breakdown).map(([cat, detail]) => ({
          label: cat,
          amount: detail.amount_pkr,
          percentage:
            summary.total_expense_pkr > 0
              ? (detail.amount_pkr / summary.total_expense_pkr) * 100
              : 0,
          color: categoryColors[cat] || '#7C4DFF',
        }))
      : [
          { label: 'Groceries', amount: 12500, percentage: 40, color: '#7C4DFF' },
          { label: 'Electricity', amount: 6200, percentage: 20, color: '#E8D44D' },
          { label: 'Transport', amount: 12400, percentage: 40, color: '#4CAF50' },
        ];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Balance and monthly budget */}
      <StatCard
        totalSpent={totalSpent}
        budgetStatus={budgetStatus}
        budgetLoading={loading}
        budgetError={budgetStatusError}
      />

      {/* Expenses Donut Chart Card (Reference Screen 1) */}
      <View style={styles.chartCard}>
        <View style={styles.chartCardHeader}>
          <View>
            <Text style={styles.chartCardTitle}>Expenses</Text>
            <Text style={styles.chartCardDate}>
              {summary ? `${summary.month}/${summary.year} Overview` : 'Current Month Overview'}
            </Text>
          </View>
          <Text style={styles.chartCardTotalAmount}>
            Rs. {(totalSpent ?? 0).toLocaleString()}
          </Text>
        </View>
        <DonutChart segments={donutSegments} size={130} strokeWidth={24} />
      </View>

      {/* Today / Budget Flow Card (Reference Screen 1) */}
      <View style={styles.flowCard}>
        <View style={styles.flowHeader}>
          <Text style={styles.flowTitle}>Overview</Text>
        </View>
        <View style={styles.flowRow}>
          <View style={styles.flowCol}>
            <Text style={styles.flowColLabel}>Allocated Budget</Text>
            <Text style={styles.flowColIncome}>
              + Rs. {(budgetStatus?.total_budget_pkr ?? 50000).toLocaleString()}
            </Text>
            <View style={styles.flowBarIncome} />
          </View>
          <Text style={styles.flowSlash}>/</Text>
          <View style={styles.flowCol}>
            <Text style={styles.flowColLabel}>Expenses</Text>
            <Text style={styles.flowColExpense}>
              - Rs. {(totalSpent ?? 0).toLocaleString()}
            </Text>
            <View style={styles.flowBarExpense} />
          </View>
        </View>
      </View>

      {/* Pill Switcher */}
      <View style={styles.pillSwitcherRow}>
        <TouchableOpacity style={[styles.pillSwitcher, styles.pillSwitcherActive]} activeOpacity={0.8}>
          <Ionicons name="pie-chart-outline" size={13} color={COLORS.royalBlue} />
          <Text style={[styles.pillSwitcherText, styles.pillSwitcherTextActive]}>Category Budgets</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.pillSwitcher} onPress={onOpenGrocery} activeOpacity={0.8}>
          <Ionicons name="basket-outline" size={13} color={COLORS.charcoalMuted} />
          <Text style={styles.pillSwitcherText}>Pantry & Market</Text>
        </TouchableOpacity>
      </View>

      {loading && <View style={styles.dataState}><ActivityIndicator color={COLORS.royalBlue} /><Text style={styles.stateText}>Loading your financial data…</Text></View>}
      {!!error && <TouchableOpacity onPress={onRetry} style={styles.errorState}><Text style={styles.errorText}>{error}  Tap to retry.</Text></TouchableOpacity>}

      {/* Allocated Reserves Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Allocated Reserves</Text>
        <Text style={styles.sectionSubtleLabel}>Real-time category status</Text>
      </View>

      <View style={styles.categoryCard}>
        {summary && Object.entries(summary.category_breakdown).length > 0 ? (
          Object.entries(summary.category_breakdown).map(([category, detail]) => {
            const catSpent = detail.amount_pkr;
            return (
              <View key={category} style={styles.reserveRow}>
                <View style={styles.reserveIconBox}>
                  <Ionicons
                    name={
                      category === 'Groceries' ? 'cart-outline' :
                      category === 'Electricity' ? 'flash-outline' :
                      category === 'Fuel & Transport' ? 'car-outline' :
                      category === 'Healthcare' ? 'medkit-outline' :
                      category === 'Education' ? 'school-outline' : 'wallet-outline'
                    }
                    size={18}
                    color={COLORS.royalBlue}
                  />
                </View>
                <View style={styles.reserveInfoCol}>
                  <View style={styles.reserveTopLine}>
                    <Text style={styles.reserveName}>{category}</Text>
                    <View style={styles.reserveSafeBadge}>
                      <Text style={styles.reserveSafeBadgeText}>Tracked</Text>
                    </View>
                  </View>
                  <View style={styles.reserveBottomLine}>
                    <Text style={styles.reserveAmount}>Rs. {catSpent.toLocaleString()}</Text>
                    <Text style={styles.reservePace}>Normal pace</Text>
                  </View>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.stateText}>
            {loading ? ' ' : error ? 'Category breakdown unavailable.' : 'No expenses recorded this month.'}
          </Text>
        )}
      </View>

      {/* Advisory Banner (Matching Screen 1) */}
      <View style={styles.advisoryCard}>
        <View style={styles.advisoryHeaderRow}>
          <Ionicons name="sparkles" size={14} color={COLORS.mutedGold} />
          <Text style={styles.advisoryTag}>KHARCHAAI PRIVATE ADVISORY</Text>
        </View>
        <Text style={styles.advisoryText}>
          Based on grocery cadence: consolidating bi-weekly staple pantry orders saves up to Rs. 2,400 monthly on transport and retail delivery fees.
        </Text>
        <TouchableOpacity style={styles.advisoryActionBtn} onPress={onOpenGrocery} activeOpacity={0.8}>
          <Text style={styles.advisoryActionBtnText}>Review Grocery Plan</Text>
        </TouchableOpacity>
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
      {/* 4. Recent Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>View All ({transactions.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {!loading && !error && transactions.length === 0 && <Text style={styles.stateText}>No expenses recorded yet.</Text>}
        {transactions.slice(0, 5).map((tx) => (
          <TransactionRow key={tx.id} transaction={tx} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  chartCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#E8E5FB',
    shadowColor: '#7C4DFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  chartCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  chartCardTitle: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  chartCardDate: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
  chartCardTotalAmount: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: '#7C4DFF',
  },
  flowCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#E8E5FB',
    shadowColor: '#7C4DFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  flowHeader: {
    marginBottom: 10,
  },
  flowTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flowCol: {
    flex: 1,
  },
  flowColLabel: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginBottom: 4,
  },
  flowColIncome: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#5C6BC0',
    marginBottom: 6,
  },
  flowColExpense: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FF7043',
    marginBottom: 6,
  },
  flowSlash: {
    fontSize: 18,
    color: '#D1D5DB',
    marginHorizontal: 12,
  },
  flowBarIncome: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#5C6BC0',
    width: '90%',
  },
  flowBarExpense: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FF7043',
    width: '90%',
  },
  pillSwitcherRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
  },
  pillSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  pillSwitcherActive: {
    backgroundColor: COLORS.iceBlue,
    borderColor: 'rgba(18, 61, 40, 0.25)',
  },
  pillSwitcherText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.charcoalMuted,
  },
  pillSwitcherTextActive: {
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  sectionSubtleLabel: {
    fontSize: 11,
    color: COLORS.charcoalLight,
  },
  reserveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F3FF',
    gap: 10,
  },
  reserveIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDE9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reserveInfoCol: {
    flex: 1,
  },
  reserveTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reserveName: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  reserveSafeBadge: {
    backgroundColor: '#EDE9FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  reserveSafeBadgeText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#7C4DFF',
  },
  reserveBottomLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 3,
  },
  reserveAmount: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
  },
  reservePace: {
    fontSize: 10.5,
    color: COLORS.charcoalLight,
  },
  advisoryCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: 'rgba(197, 168, 105, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  advisoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  advisoryTag: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: '#8A7036',
    letterSpacing: 0.5,
  },
  advisoryText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.charcoal,
  },
  advisoryActionBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  advisoryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  dataState: { marginHorizontal: SPACING.base, marginTop: SPACING.sm, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorState: { marginHorizontal: SPACING.base, marginTop: SPACING.sm },
  errorText: { color: COLORS.danger, fontSize: 12 },
  stateText: { color: COLORS.charcoalMuted, fontSize: 12, paddingVertical: SPACING.sm },
  categoryCard: { marginHorizontal: SPACING.base, paddingHorizontal: SPACING.md, backgroundColor: COLORS.surfaceCard, borderRadius: 16, borderWidth: 1, borderColor: '#EEF0F5' },
  categoryRow: { minHeight: 42, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F1F5' },
  categoryName: { color: COLORS.charcoal, fontSize: 12 },
  categoryAmount: { color: COLORS.charcoal, fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.semibold },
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

