import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatCard } from '../components/StatCard';
import { DonutChart, DonutSegment } from '../components/DonutChart';
import { TransactionRow } from '../components/TransactionRow';
import { ActionTile } from '../components/ActionTile';
import { RobotIcon } from '../components/RobotIcon';
import { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { AnimatedNumber, AnimatedProgressBar, FadeIn, Float, PressableScale, Skeleton } from '../motion';
import { Card, EmptyState, ErrorBanner, IconBadge, SectionHeader, Tag } from '../ui';
import { loggingStreak, money, parseDate, pick, startOfDay, type AppLanguage } from '../utils/format';
import type { MonthlyExpenseSummary, BudgetStatus } from '../types/api';
import { FONT } from '../theme/fonts';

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
    return Object.entries(summary.category_breakdown).map(([category, detail]) => {
      const meta = getCategoryMeta(category);
      return {
        label: pick(language, meta.roman, meta.label, meta.urdu),
        amount: detail.amount_pkr,
        percentage: summary.total_expense_pkr > 0 ? (detail.amount_pkr / summary.total_expense_pkr) * 100 : 0,
        color: meta.color,
      };
    });
  }, [summary, language]);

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

  const monthlyTransactions = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const inMonth = transactions.filter((tx) => {
      const d = parseDate(tx.isoDate ?? tx.date);
      return d ? d.getMonth() === curMonth && d.getFullYear() === curYear : false;
    });
    return inMonth.length > 0 ? inMonth : transactions;
  }, [transactions]);

  const topCategory = useMemo(() => {
    if (!summary?.category_breakdown || summary.total_expense_pkr <= 0) return null;
    const [name, detail] = Object.entries(summary.category_breakdown).sort((a, b) => b[1].amount_pkr - a[1].amount_pkr)[0] ?? [];
    if (!name || !detail) return null;
    return { meta: getCategoryMeta(name), amount: detail.amount_pkr, pct: Math.round((detail.amount_pkr / summary.total_expense_pkr) * 100) };
  }, [summary]);

  const hasBudget =
    !!budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';
  const totalBudgetVal = hasBudget ? budgetStatus!.total_budget_pkr : 0;
  const totalSpentVal = summary?.total_expense_pkr ?? 0;
  const flowMax = Math.max(totalBudgetVal, totalSpentVal, 1);

  const reserveRows = useMemo(() => {
    const budgetMap = new Map(
      (budgetStatus?.category_details ?? [])
        .filter((d) => d.category)
        .map((d) => [d.category as string, d]),
    );
    const breakdownEntries = Object.entries(summary?.category_breakdown ?? {});
    const categories = new Set<string>([
      ...breakdownEntries.map(([cat]) => cat),
      ...Array.from(budgetMap.keys()),
    ]);
    return Array.from(categories)
      .map((cat) => {
        const spent = summary?.category_breakdown?.[cat]?.amount_pkr ?? budgetMap.get(cat)?.spent_pkr ?? 0;
        const budgetDetail = budgetMap.get(cat);
        return { category: cat, meta: getCategoryMeta(cat), spent, budgetDetail };
      })
      .sort((a, b) => b.spent - a.spent);
  }, [summary, budgetStatus]);

  return (
    <ScrollView
      style={{ flex: 1 }}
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
      <SectionHeader title={L('Kya karna hai?', 'Quick actions', 'فوری کام')} />
      <FadeIn delay={120} style={[styles.actions, styles.hPad]}>
        <ActionTile title={L('Bol kar likho', 'Voice entry', 'بول کر لکھیں')} urduSubtitle={L('Urdu mein boliye', 'Speak in Urdu', 'اردو میں بولیں')} icon="mic" gradient={gradients.mint} badge={L('AI', 'AI', 'اے آئی')} onPress={onOpenVoice} />
        <ActionTile title={L('Bill scan', 'Scan bill', 'بل اسکین')} urduSubtitle={L('Receipt ki photo', 'Snap a receipt', 'رسید کی تصویر')} icon="scan" gradient={gradients.brand} badge={L('AI', 'AI', 'اے آئی')} onPress={onOpenScan} />
        <ActionTile title={L('Rashan list', 'Grocery plan', 'راشن پلان')} urduSubtitle={L('Sauda plan karein', 'Plan the pantry', 'سودا پلان')} icon="basket" gradient={gradients.saffron} onPress={onOpenGrocery} />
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
              <Text style={{ fontFamily: FONT.regular, fontSize: 13 }}>🔥</Text>
            </View>
            <Text style={[styles.duoLabel, { color: colors.textSecondary }]}>{L('Hisab streak', 'Logging streak', 'تسلسل')}</Text>
          </View>
          <Text style={[styles.duoValue, NUMERIC, { color: colors.text }]}>
            {streak} <Text style={[styles.duoUnit, { color: colors.textTertiary }]}>{L(streak === 1 ? 'din' : 'din', streak === 1 ? 'day' : 'days', 'دن')}</Text>
          </Text>
        </Card>
      </FadeIn>

      {/* Budget vs Expenses Flow (preserved from main) */}
      <FadeIn delay={230} style={[styles.hPad, { marginTop: SPACING.sm }]}>
        <Card style={styles.flowCard}>
          <View style={styles.flowHeader}>
            <Text style={[styles.flowTitle, { color: colors.text }]}>{L('Mahana Hisab Flow', 'Monthly Budget Flow', 'ماہانہ بجٹ فلو')}</Text>
            {onOpenBudgets && (
              <PressableScale onPress={onOpenBudgets}>
                <Text style={[styles.flowManage, { color: colors.primaryText }]}>{L('Budget set karein', 'Manage', 'ترتیب')}</Text>
              </PressableScale>
            )}
          </View>
          <View style={styles.flowRow}>
            <View style={styles.flowCol}>
              <Text style={[styles.flowColLabel, { color: colors.textTertiary }]}>{L('Kul Budget', 'Total Budget', 'کل بجٹ')}</Text>
              <Text style={[styles.flowColAmount, NUMERIC, { color: colors.primaryText }]} numberOfLines={1}>
                {hasBudget ? `+ ${money(totalBudgetVal)}` : L('Set nahi', 'Not set', 'مقرر نہیں')}
              </Text>
              <AnimatedProgressBar
                progress={hasBudget ? totalBudgetVal / flowMax : 0}
                colors={gradients.brand}
                trackColor={colors.surfaceAlt}
                height={5}
              />
            </View>
            <View style={[styles.flowDivider, { backgroundColor: colors.border }]} />
            <View style={styles.flowCol}>
              <Text style={[styles.flowColLabel, { color: colors.textTertiary }]}>{L('Kharchay', 'Expenses', 'اخراجات')}</Text>
              <Text style={[styles.flowColAmount, NUMERIC, { color: colors.coral }]} numberOfLines={1}>
                − {money(totalSpentVal)}
              </Text>
              <AnimatedProgressBar
                progress={totalSpentVal / flowMax}
                colors={gradients.coral}
                trackColor={colors.surfaceAlt}
                height={5}
              />
            </View>
          </View>
        </Card>
      </FadeIn>

      {/* Where did the money go */}
      <SectionHeader
        title={L('Paisa kahan gaya?', 'Where it went', 'پیسہ کہاں گیا؟')}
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
            <DonutChart segments={segments} totalAmount={summary?.total_expense_pkr} size={148} strokeWidth={18} centerLabel={L('Kul', 'Total', 'کل')} language={language} />
          ) : (
            <EmptyState
              compact
              icon="pie-chart"
              title={L('Abhi koi kharcha nahi', 'No spending yet', 'ابھی کوئی خرچہ نہیں')}
              message={L('Pehla kharcha add karein — chart khud ban jaye ga ✨', 'Add your first expense and the chart builds itself ✨', 'پہلا خرچہ شامل کریں')}
              actionLabel={onOpenAddExpense ? L('Kharcha add karein', 'Add expense', 'خرچہ شامل کریں') : undefined}
              onAction={onOpenAddExpense}
            />
          )}
        </Card>
      </FadeIn>

      {/* Allocated Reserves (preserved from main) */}
      <SectionHeader
        title={L('Khatay Aur Reserves', 'Allocated Reserves', 'مخصوص فنڈز اور کھاتے')}
        subtitle={L('Real-time hisab kitab', 'Real-time category status', 'براہِ راست تفصیل')}
        actionLabel={onOpenBudgets ? L('Budgets', 'Budgets', 'بجٹ') : undefined}
        onAction={onOpenBudgets}
      />
      <FadeIn delay={290} style={styles.hPad}>
        <Card>
          {loading && reserveRows.length === 0 ? (
            <Skeleton height={84} color={colors.surfaceAlt} />
          ) : reserveRows.length === 0 ? (
            <Text style={[styles.emptyReserveText, { color: colors.textSecondary }]}>
              {error ? L('Category breakdown abhi available nahi.', 'Category breakdown unavailable.', 'زمرہ وار تفصیل دستیاب نہیں۔') : L('Is mahine abhi koi kharcha ya budget nahi.', 'No expenses or budgets recorded this month.', 'اس ماہ کوئی خرچہ یا بجٹ درج نہیں ہوا۔')}
            </Text>
          ) : (
            reserveRows.map((row, idx) => {
              const bd = row.budgetDetail;
              const hasCatBudget = !!bd && bd.limit_pkr > 0;
              const pct = hasCatBudget
                ? Math.min(100, Math.round(bd!.utilization_percentage))
                : summary?.total_expense_pkr
                ? Math.round((row.spent / summary.total_expense_pkr) * 100)
                : 0;
              const statusColor = hasCatBudget && bd!.is_overspent
                ? colors.coral
                : hasCatBudget && bd!.pacing_alert
                ? colors.saffron
                : colors.primaryText;
              const badgeText = hasCatBudget
                ? bd!.is_overspent
                  ? L('Limit cross', 'Over', 'حد سے زیادہ')
                  : bd!.pacing_alert
                  ? L('Tez pace', 'Fast', 'تیز رفتار')
                  : `${pct}%`
                : L('Tracked', 'Tracked', 'ٹریک شدہ');
              return (
                <View
                  key={row.category}
                  style={[
                    styles.reserveRow,
                    idx < reserveRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                >
                  <IconBadge icon={row.meta.icon} gradient={row.meta.gradient} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.reserveTop}>
                      <Text style={[styles.reserveName, { color: colors.text }]} numberOfLines={1}>
                        {L(row.meta.roman, row.meta.label, row.meta.urdu)}
                      </Text>
                      <Tag label={badgeText} color={statusColor} />
                    </View>
                    <View style={styles.reserveBottom}>
                      <Text style={[styles.reserveAmount, NUMERIC, { color: colors.textSecondary }]}>
                        {hasCatBudget ? `${money(row.spent)} / ${money(bd!.limit_pkr)}` : money(row.spent)}
                      </Text>
                      <Text style={[styles.reservePace, { color: colors.textTertiary }]}>
                        {hasCatBudget ? `${money(Math.max(0, bd!.remaining_pkr))} ${L('baqi', 'left', 'باقی')}` : `${pct}% ${L('hissa', 'share', 'حصہ')}`}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </Card>
      </FadeIn>

      {/* AI nudge */}
      {topCategory && (
        <FadeIn delay={320} style={styles.hPad}>
          <PressableScale onPress={onOpenInsights} disabled={!onOpenInsights} scaleTo={0.98} style={styles.tipShell}>
            <LinearGradient
              colors={[`${topCategory.meta.color}33`, `${colors.primary}1A`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.tip, { borderColor: `${topCategory.meta.color}55` }]}
            >
              <Float distance={4}>
                <View style={[styles.tipBot, { backgroundColor: colors.surface }]}>
                  <RobotIcon size={28} />
                </View>
              </Float>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tipKicker, { color: topCategory.meta.color }]}>{L('KHARCHAAI MASHWARA', 'KHARCHAAI TIP', 'خرچہ اے آئی مشورہ')}</Text>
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

      {/* Monthly Expenses */}
      <SectionHeader
        title={L('Is mahine ke kharchay', 'This month’s expenses', 'اس ماہ کے اخراجات')}
        actionLabel={transactions.length > 0 ? `${L('Sab', 'All', 'تمام')} (${transactions.length})` : undefined}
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
              title={L('Khaata khaali hai', 'Nothing logged yet', 'کھاتہ خالی ہے')}
              message={L('Mic dabayein aur boliye "500 ka petrol" — bas!', 'Tap the mic and say "500 for petrol" — done!', 'مائیک دبائیں اور بولیں')}
            />
          </Card>
        )}
        {monthlyTransactions.map((tx, index) => (
          <TransactionRow key={tx.id} transaction={tx} index={index} language={language} />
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
    fontFamily: FONT.bold,
    flexShrink: 1,
  },
  duoValue: {
    fontSize: 20,
    fontFamily: FONT.black,
    letterSpacing: -0.4,
  },
  duoUnit: {
    fontSize: 13,
    fontFamily: FONT.bold,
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
    fontFamily: FONT.black,
    letterSpacing: 1,
    marginBottom: 3,
  },
  tipText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: FONT.semibold,
  },
  flowCard: {
    padding: SPACING.md,
  },
  flowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  flowTitle: {
    fontSize: 13.5,
    fontFamily: FONT.heavy,
  },
  flowManage: {
    fontSize: 12,
    fontFamily: FONT.bold,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  flowCol: {
    flex: 1,
    gap: 5,
  },
  flowColLabel: {
    fontSize: 11,
    fontFamily: FONT.bold,
  },
  flowColAmount: {
    fontSize: 14.5,
    fontFamily: FONT.black,
  },
  flowDivider: {
    width: 1,
    height: 36,
  },
  emptyReserveText: {
    fontSize: 12.5,
    fontFamily: FONT.semibold,
  },
  reserveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  reserveTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reserveName: {
    fontSize: 13.5,
    fontFamily: FONT.heavy,
    flexShrink: 1,
  },
  reserveBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  reserveAmount: {
    fontSize: 12,
    fontFamily: FONT.semibold,
  },
  reservePace: {
    fontSize: 11,
    fontFamily: FONT.medium,
  },
});
