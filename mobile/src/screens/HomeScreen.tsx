import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatCard } from '../components/StatCard';
import { DonutChart, DonutSegment } from '../components/DonutChart';
import { TransactionRow } from '../components/TransactionRow';
import { ActionTile } from '../components/ActionTile';
import { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { AnimatedNumber, FadeIn, Float, PressableScale, Skeleton } from '../motion';
import { Card, EmptyState, ErrorBanner, SectionHeader } from '../ui';
import { loggingStreak, money, parseDate, pick, startOfDay, type AppLanguage } from '../utils/format';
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
  onOpenInsights?: () => void;
  onOpenBudgets?: () => void;
  onOpenAddExpense?: () => void;
  language?: AppLanguage;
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
  onOpenInsights,
  onOpenBudgets,
  onOpenAddExpense,
  language = 'roman_urdu',
}) => {
  const { colors, gradients } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);

  const segments: DonutSegment[] = useMemo(() => {
    if (!summary?.category_breakdown) return [];
    return Object.entries(summary.category_breakdown).map(([category, detail]) => ({
      label: getCategoryMeta(category).label,
      amount: detail.amount_pkr,
      percentage: summary.total_expense_pkr > 0 ? (detail.amount_pkr / summary.total_expense_pkr) * 100 : 0,
      color: getCategoryMeta(category).color,
    }));
  }, [summary]);

  const todayTotal = useMemo(() => {
    const today = startOfDay(new Date()).getTime();
    return transactions
      .filter((tx) => {
        const date = parseDate(tx.isoDate);
        return date && startOfDay(date).getTime() === today;
      })
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [transactions]);

  const streak = useMemo(() => loggingStreak(transactions.map((tx) => tx.isoDate)), [transactions]);

  const topCategory = useMemo(() => {
    if (!summary?.category_breakdown || summary.total_expense_pkr <= 0) return null;
    const [name, detail] = Object.entries(summary.category_breakdown).sort((a, b) => b[1].amount_pkr - a[1].amount_pkr)[0] ?? [];
    if (!name || !detail) return null;
    return { meta: getCategoryMeta(name), amount: detail.amount_pkr, pct: Math.round((detail.amount_pkr / summary.total_expense_pkr) * 100) };
  }, [summary]);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRetry} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      <FadeIn from="scale" duration={500}>
        <StatCard
          totalSpent={summary?.total_expense_pkr ?? (loading ? null : 0)}
          budgetStatus={budgetStatus}
          budgetLoading={loading}
          budgetError={budgetStatusError}
          language={language}
          onSetBudget={onOpenBudgets}
        />
      </FadeIn>

      {!!error && (
        <FadeIn delay={80}>
          <ErrorBanner message={error} onRetry={onRetry} style={styles.hPad} />
        </FadeIn>
      )}

      {/* Quick actions */}
      <SectionHeader title={L('Quick actions', 'Quick actions', 'فوری کام')} />
      <FadeIn delay={120} style={[styles.actions, styles.hPad]}>
        <ActionTile title={L('Voice entry', 'Voice entry', 'بول کر لکھیں')} urduSubtitle={L('Urdu ya English', 'Urdu or English', 'اردو یا انگریزی')} icon="mic" gradient={gradients.mint} badge="AI" onPress={onOpenVoice} />
        <ActionTile title={L('Scan receipt', 'Scan receipt', 'رسید اسکین')} urduSubtitle={L('Bill ya receipt', 'Bills & receipts', 'بل یا رسید')} icon="scan" gradient={gradients.brand} badge="AI" onPress={onOpenScan} />
        <ActionTile title={L('Grocery plan', 'Grocery plan', 'راشن پلان')} urduSubtitle={L('Mahana list', 'Monthly list', 'ماہانہ فہرست')} icon="basket" gradient={gradients.saffron} onPress={onOpenGrocery} />
      </FadeIn>

      {/* Today + streak */}
      <FadeIn delay={200} style={[styles.duoRow, styles.hPad]}>
        <Card style={styles.duoCard}>
          <View style={styles.duoHead}>
            <View style={[styles.duoIcon, { backgroundColor: colors.skySoft }]}>
              <Ionicons name="sunny" size={15} color={colors.sky} />
            </View>
            <Text style={[styles.duoLabel, { color: colors.textSecondary }]}>{L('Aaj ka kharcha', 'Spent today', 'آج کا خرچہ')}</Text>
          </View>
          {loading && transactions.length === 0 ? (
            <Skeleton height={24} width={90} color={colors.surfaceAlt} />
          ) : (
            <AnimatedNumber value={todayTotal} format={(v) => money(v)} style={[styles.duoValue, NUMERIC, { color: colors.text }]} />
          )}
        </Card>
        <Card style={styles.duoCard}>
          <View style={styles.duoHead}>
            <View style={[styles.duoIcon, { backgroundColor: colors.saffronSoft }]}>
              <Ionicons name="flame" size={15} color={colors.saffron} />
            </View>
            <Text style={[styles.duoLabel, { color: colors.textSecondary }]}>{L('Logging streak', 'Logging streak', 'تسلسل')}</Text>
          </View>
          <Text style={[styles.duoValue, NUMERIC, { color: colors.text }]}>
            {streak} <Text style={[styles.duoUnit, { color: colors.textTertiary }]}>{L(streak === 1 ? 'din' : 'din', streak === 1 ? 'day' : 'days', 'دن')}</Text>
          </Text>
        </Card>
      </FadeIn>

      {/* Where did the money go */}
      <SectionHeader
        title={L('Spending breakdown', 'Spending breakdown', 'اخراجات کی تفصیل')}
        subtitle={summary ? `${summary.total_transactions} ${L('kharchay is mahine', 'expenses this month', 'اخراجات اس ماہ')}` : undefined}
        actionLabel={onOpenInsights ? L('Tafseel', 'Details', 'تفصیل') : undefined}
        onAction={onOpenInsights}
      />
      <FadeIn delay={260} style={styles.hPad}>
        <Card>
          {loading && !summary ? (
            <View style={styles.skeletonRow}>
              <Skeleton width={140} height={140} radius={70} color={colors.surfaceAlt} />
              <View style={{ flex: 1, gap: 10 }}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} height={18} color={colors.surfaceAlt} />
                ))}
              </View>
            </View>
          ) : segments.length > 0 ? (
            <DonutChart segments={segments} totalAmount={summary?.total_expense_pkr} size={148} strokeWidth={18} centerLabel={L('Total', 'Total', 'کل')} />
          ) : (
            <EmptyState
              compact
              icon="pie-chart"
              title={L('Is mahine koi kharcha nahi', 'No spending this month', 'ابھی کوئی خرچہ نہیں')}
              message={L('Pehla kharcha add karein, breakdown yahan nazar aaye ga.', 'Add your first expense to see the breakdown.', 'پہلا خرچہ شامل کریں')}
              actionLabel={onOpenAddExpense ? L('Kharcha add karein', 'Add expense', 'خرچہ شامل کریں') : undefined}
              onAction={onOpenAddExpense}
            />
          )}
        </Card>
      </FadeIn>

      {/* AI nudge */}
      {topCategory && (
        <FadeIn delay={320} style={styles.hPad}>
          <PressableScale onPress={onOpenInsights} disabled={!onOpenInsights} scaleTo={0.98} style={styles.tipShell}>
            <LinearGradient
              colors={[colors.surface, colors.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.tip, { borderColor: colors.border }]}
            >
              <Float distance={4}>
                <View style={[styles.tipBot, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="sparkles" size={20} color={colors.primaryText} />
                </View>
              </Float>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tipKicker, { color: colors.primaryText }]}>{L('AI INSIGHT', 'AI INSIGHT', 'اے آئی مشورہ')}</Text>
                <Text style={[styles.tipText, { color: colors.text }]}>
                  {L(
                    `Is mahine sab se zyada ${topCategory.meta.roman} par — ${topCategory.pct}% (${money(topCategory.amount)}). AI auditor se poora jaiza lein?`,
                    `${topCategory.meta.label} is your biggest spend this month — ${topCategory.pct}% (${money(topCategory.amount)}). Want a full AI audit?`,
                    `اس ماہ سب سے زیادہ خرچہ ${topCategory.meta.urdu} پر ہوا — ${topCategory.pct}%۔ مکمل جائزہ لیں؟`,
                  )}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </LinearGradient>
          </PressableScale>
        </FadeIn>
      )}

      {/* Recent */}
      <SectionHeader
        title={L('Recent transactions', 'Recent transactions', 'حالیہ اخراجات')}
        actionLabel={transactions.length > 0 ? `${L('View all', 'View all', 'تمام')} (${transactions.length})` : undefined}
        onAction={onOpenTransactions}
      />
      <View style={styles.hPad}>
        {loading && transactions.length === 0
          ? [0, 1, 2].map((i) => <Skeleton key={i} height={70} radius={RADIUS.lg} color={colors.surface} style={{ marginBottom: SPACING.sm }} />)
          : null}
        {!loading && !error && transactions.length === 0 && (
          <Card>
            <EmptyState
              compact
              icon="receipt"
              gradient={gradients.mint}
              title={L('Abhi koi transaction nahi', 'No transactions yet', 'ابھی کوئی ٹرانزیکشن نہیں')}
              message={L('Mic se bolein, receipt scan karein, ya manually add karein.', 'Speak, scan a receipt, or add one manually.', 'بول کر، رسید اسکین کر کے یا خود شامل کریں')}
            />
          </Card>
        )}
        {transactions.slice(0, 5).map((tx, index) => (
          <TransactionRow key={tx.id} transaction={tx} index={index} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: {
    marginHorizontal: SPACING.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  duoRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  duoCard: {
    flex: 1,
    padding: SPACING.md,
  },
  duoHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  duoIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duoLabel: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    flexShrink: 1,
  },
  duoValue: {
    fontSize: 20,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: -0.4,
  },
  duoUnit: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.base,
  },
  tipShell: {
    marginTop: SPACING.md,
    borderRadius: RADIUS.xl,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.base,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
  },
  tipBot: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipKicker: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: 1,
    marginBottom: 3,
  },
  tipText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
});
