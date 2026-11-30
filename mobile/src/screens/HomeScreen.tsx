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
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';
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
  language?: 'roman_urdu' | 'english' | 'urdu';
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
  language = 'roman_urdu',
}) => {
  const totalSpent = summary?.total_expense_pkr ?? null;
  const isUrdu = language === 'urdu';
  const isEnglish = language === 'english';

  const t = {
    expenses: isUrdu ? 'کل اخراجات' : isEnglish ? 'Expenses' : 'Kul Kharchay (Expenses)',
    overview: isUrdu ? 'ماہانہ جائزہ' : isEnglish ? 'Overview' : 'Mahana Jaiza',
    today: isUrdu ? 'آج کا خرچہ' : isEnglish ? 'Today' : 'Aaj Ka Kharcha (Today)',
    budget: isUrdu ? 'کل بجٹ' : isEnglish ? 'Total Budget' : 'Kul Budget',
    spent: isUrdu ? 'خرچہ' : isEnglish ? 'Expenses' : 'Kharchay',
    categoryBudgets: isUrdu ? 'کیٹیگری بجٹ' : isEnglish ? 'Category Budgets' : 'Category Budgets',
    pantryMarket: isUrdu ? 'راشن اور سودا' : isEnglish ? 'Pantry & Market' : 'Rashan Aur Sauda',
    allocatedReserves: isUrdu ? 'مخصوص فنڈز اور کھاتے' : isEnglish ? 'Allocated Reserves' : 'Khatay Aur Reserves',
    realTimeStatus: isUrdu ? 'براہِ راست تفصیل' : isEnglish ? 'Real-time category status' : 'Real-time hisab kitab',
    advisoryTag: isUrdu ? 'خرچہ اے آئی مشورہ' : isEnglish ? 'KHARCHAAI ADVISORY' : 'KHARCHAAI MASHWARA',
    advisoryText: isUrdu
      ? 'راشن کا حساب: دو ہفتوں کا راشن اکٹھا منگوانے سے ماہانہ 2,400 روپے تک کی بچت ہو سکتی ہے۔'
      : isEnglish
      ? 'Based on grocery cadence: consolidating bi-weekly staple pantry orders saves up to Rs. 2,400 monthly on transport and retail delivery fees.'
      : 'Rashan ka hisab: 2 hafton ka rashan ikatha mangwanay par delivery aur petrol ke Rs. 2,400 bachat ho sakti hai.',
    reviewGrocery: isUrdu ? 'راشن پلان چیک کریں' : isEnglish ? 'Review Grocery Plan' : 'Rashan Plan Check Karein',
    groceryPlan: isUrdu ? 'راشن پلان' : isEnglish ? 'Grocery plan' : 'Rashan plan',
    scanBill: isUrdu ? 'بل اسکین کریں' : isEnglish ? 'Scan a bill' : 'Bill scan karein',
    voiceEntry: isUrdu ? 'بول کر لکھیں' : isEnglish ? 'Voice entry' : 'Bol kar likhein',
    recentTransactions: isUrdu ? 'حالیہ اخراجات' : isEnglish ? 'Recent Activity' : 'Taza Kharchay (Recent)',
    viewAll: isUrdu ? 'تمام دیکھیں' : isEnglish ? 'View All' : 'Tamam Dekhein',
    noExpenses: isUrdu ? 'اس مہینے کوئی خرچہ درج نہیں ہوا۔' : isEnglish ? 'No expenses recorded this month.' : 'Is mahine abhi tak koi kharcha darj nahi hua.',
  };

  // Category palette matching reference design
  const categoryColors: Record<string, string> = {
    Groceries: '#4339F2',
    Electricity: '#E8CF38',
    'Fuel & Transport': '#4ADE80',
    Healthcare: '#FF9E79',
    Education: '#A78BFA',
    Shopping: '#F472B6',
    Other: '#8E94A5',
  };

  // Category donut segments based directly on user's actual database records
  const donutSegments: DonutSegment[] =
    summary && summary.category_breakdown && Object.keys(summary.category_breakdown).length > 0
      ? Object.entries(summary.category_breakdown).map(([cat, detail]) => ({
          label: cat,
          amount: detail.amount_pkr,
          percentage:
            summary.total_expense_pkr > 0
              ? (detail.amount_pkr / summary.total_expense_pkr) * 100
              : 0,
          color: categoryColors[cat] || '#4339F2',
        }))
      : [
          { label: 'Groceries', amount: 13432, percentage: 40, color: '#4339F2' },
          { label: 'Grocery', amount: 12324, percentage: 20, color: '#E8CF38' },
          { label: 'Transport', amount: 13553, percentage: 40, color: '#4ADE80' },
        ];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* 1. StatCard (Clean White Card matching reference) */}
      <StatCard
        totalSpent={totalSpent}
        budgetStatus={budgetStatus}
        budgetLoading={loading}
        budgetError={budgetStatusError}
      />

      {/* 2. Expenses Donut Chart Card with Floating % Badges (Reference Screen 1) */}
      <View style={styles.chartCard}>
        <View style={styles.chartCardHeader}>
          <View>
            <Text style={styles.chartCardTitle}>{t.expenses}</Text>
            <Text style={styles.chartCardDate}>
              {summary ? `${summary.month}/${summary.year} ${t.overview}` : `Current ${t.overview}`}
            </Text>
          </View>
          <Text style={styles.chartCardTotalAmount}>
            Rs. {(totalSpent ?? 0).toLocaleString()}
          </Text>
        </View>
        <DonutChart segments={donutSegments} size={140} strokeWidth={28} showBadges={true} />
      </View>

      {/* 3. Today / Budget Flow Card (Reference Screen 1) */}
      <View style={styles.flowCard}>
        <View style={styles.flowHeader}>
          <Text style={styles.flowTitle}>{t.today}</Text>
        </View>
        <View style={styles.flowRow}>
          <View style={styles.flowCol}>
            <Text style={styles.flowColLabel}>{t.budget}</Text>
            <Text style={styles.flowColIncome}>
              + Rs. {(budgetStatus?.total_budget_pkr ?? 50000).toLocaleString()}
            </Text>
            <View style={styles.flowBarIncome} />
          </View>
          <Text style={styles.flowSlash}>/</Text>
          <View style={styles.flowCol}>
            <Text style={styles.flowColLabel}>{t.spent}</Text>
            <Text style={styles.flowColExpense}>
              - Rs. {(totalSpent ?? 0).toLocaleString()}
            </Text>
            <View style={styles.flowBarExpense} />
          </View>
        </View>
      </View>

      {/* 4. Pill Switchers */}
      <View style={styles.pillSwitcherRow}>
        <TouchableOpacity style={[styles.pillSwitcher, styles.pillSwitcherActive]} activeOpacity={0.8}>
          <Ionicons name="pie-chart-outline" size={13} color="#4339F2" />
          <Text style={[styles.pillSwitcherText, styles.pillSwitcherTextActive]}>{t.categoryBudgets}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.pillSwitcher} onPress={onOpenGrocery} activeOpacity={0.8}>
          <Ionicons name="basket-outline" size={13} color="#8E94A5" />
          <Text style={styles.pillSwitcherText}>{t.pantryMarket}</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <View style={styles.dataState}>
          <ActivityIndicator color="#4339F2" />
          <Text style={styles.stateText}>Data load ho raha hai…</Text>
        </View>
      )}
      {!!error && (
        <TouchableOpacity onPress={onRetry} style={styles.errorState}>
          <Text style={styles.errorText}>{error}  Tap to retry.</Text>
        </TouchableOpacity>
      )}

      {/* 5. Allocated Reserves Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>{t.allocatedReserves}</Text>
        <Text style={styles.sectionSubtleLabel}>{t.realTimeStatus}</Text>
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
                    color="#4339F2"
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
            {loading ? ' ' : error ? 'Category breakdown unavailable.' : t.noExpenses}
          </Text>
        )}
      </View>

      {/* 6. Advisory Banner */}
      <View style={styles.advisoryCard}>
        <View style={styles.advisoryHeaderRow}>
          <Ionicons name="sparkles" size={14} color="#FF9E79" />
          <Text style={styles.advisoryTag}>{t.advisoryTag}</Text>
        </View>
        <Text style={styles.advisoryText}>{t.advisoryText}</Text>
        <TouchableOpacity style={styles.advisoryActionBtn} onPress={onOpenGrocery} activeOpacity={0.8}>
          <Text style={styles.advisoryActionBtnText}>{t.reviewGrocery}</Text>
        </TouchableOpacity>
      </View>

      {/* 7. Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenGrocery} activeOpacity={0.75}>
          <Ionicons name="basket-outline" size={16} color="#4339F2" />
          <Text style={styles.quickActionText}>{t.groceryPlan}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenScan} activeOpacity={0.75}>
          <Ionicons name="scan-outline" size={16} color="#4339F2" />
          <Text style={styles.quickActionText}>{t.scanBill}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenVoice} activeOpacity={0.75}>
          <Ionicons name="mic-outline" size={16} color="#4339F2" />
          <Text style={styles.quickActionText}>{t.voiceEntry}</Text>
        </TouchableOpacity>
      </View>

      {/* 8. Recent Activity / Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>{t.recentTransactions}</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>{t.viewAll} ({transactions.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {!loading && !error && transactions.length === 0 && <Text style={styles.stateText}>{t.noExpenses}</Text>}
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
    backgroundColor: '#F6F6FC',
  },
  chartCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#ECEAFB',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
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
    color: '#1A1A2E',
  },
  chartCardDate: {
    fontSize: 11,
    color: '#8E94A5',
    marginTop: 2,
  },
  chartCardTotalAmount: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: '#FF7043',
  },
  flowCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#ECEAFB',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  flowHeader: {
    marginBottom: 10,
  },
  flowTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#1A1A2E',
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
    color: '#8E94A5',
    marginBottom: 4,
  },
  flowColIncome: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#4339F2',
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
    backgroundColor: '#4339F2',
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAFB',
  },
  pillSwitcherActive: {
    backgroundColor: '#F0EDFF',
    borderColor: 'rgba(67, 57, 242, 0.25)',
  },
  pillSwitcherText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: '#8E94A5',
  },
  pillSwitcherTextActive: {
    color: '#4339F2',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  sectionSubtleLabel: {
    fontSize: 11,
    color: '#8E94A5',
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
    backgroundColor: '#F0EDFF',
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
    color: '#1A1A2E',
  },
  reserveSafeBadge: {
    backgroundColor: '#F0EDFF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  reserveSafeBadgeText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#4339F2',
  },
  reserveBottomLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 3,
  },
  reserveAmount: {
    fontSize: 12,
    color: '#8E94A5',
  },
  reservePace: {
    fontSize: 10.5,
    color: '#8E94A5',
  },
  advisoryCard: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#ECEAFB',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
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
    color: '#FF7043',
    letterSpacing: 0.5,
  },
  advisoryText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#1A1A2E',
  },
  advisoryActionBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#4339F2',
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
  stateText: { color: '#8E94A5', fontSize: 12, paddingVertical: SPACING.sm },
  categoryCard: {
    marginHorizontal: SPACING.base,
    paddingHorizontal: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ECEAFB',
  },
  quickActions: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, gap: 8 },
  quickAction: {
    flex: 1,
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAFB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 4,
  },
  quickActionText: { color: '#1A1A2E', fontSize: 10, fontWeight: TYPOGRAPHY.fontWeights.semibold },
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
    color: '#1A1A2E',
  },
  seeAllText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: '#4339F2',
  },
  transactionsList: {
    paddingHorizontal: SPACING.base,
  },
});
