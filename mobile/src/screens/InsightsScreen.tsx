import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient, ApiError } from '../services/apiClient';
import type {
  AgentQueryRequest,
  AgentQueryResponse,
  AnomalyReport,
  BudgetStatus,
  MonthlyExpenseSummary,
} from '../types/api';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

type ReportLanguage = 'english' | 'roman_urdu' | 'urdu';

const PROMPTS: Record<ReportLanguage, string> = {
  english: 'Review my current household spending, monthly category breakdown, budget status, and historical spending anomalies. Use the available financial tools before answering. Give a concise evidence-based audit and practical recommendations only when supported by my records. Clearly state if there is no budget or insufficient history. Do not infer national inflation or shop overcharging from household price changes.',
  roman_urdu: 'Mere ghar ke is mahine ke kharchay, category wise tafseel, budget status aur purane kharchon ke anomalies ka jaiza lein. Jawab se pehle available financial tools istemal karein. Sirf mere records ki bunyaad par mukhtasar audit aur munasib mashware dein. Budget ya kafi purana data na ho to wazeh batayein. Ghar ke daamon ki tabdeeli ko national inflation ya dukandar ki overcharging ka saboot na samjhein.',
  urdu: 'میرے گھر کے اس ماہ کے اخراجات، زمرہ وار تفصیل، بجٹ کی صورتحال اور سابقہ اخراجات میں غیر معمولی تبدیلیوں کا جائزہ لیں۔ جواب دینے سے پہلے دستیاب مالیاتی ٹولز استعمال کریں۔ صرف میرے ریکارڈ کی بنیاد پر مختصر اور قابلِ عمل مشورہ دیں۔ بجٹ یا کافی سابقہ ریکارڈ نہ ہو تو واضح بتائیں۔ گھریلو قیمتوں کی تبدیلی کو قومی مہنگائی یا دکاندار کی زائد قیمت وصولی کا ثبوت نہ کہیں۔',
};

const TOOL_LABELS: Record<string, string> = {
  get_monthly_expense_summary: 'Monthly summary',
  get_budget_status: 'Budget status',
  detect_spending_anomalies: 'Historical anomaly checks',
  get_category_spending_trend: 'Category trends',
};

interface InsightsScreenProps {
  summary: MonthlyExpenseSummary | null;
  budgetStatus: BudgetStatus | null;
  dataLoading: boolean;
  dataError: string | null;
  onRetryData: () => void;
}

const money = (amount: number) => `Rs. ${amount.toLocaleString()}`;

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  summary,
  budgetStatus,
  dataLoading,
  dataError,
  onRetryData,
}) => {
  const [language, setLanguage] = useState<ReportLanguage>('english');
  const [anomalyReport, setAnomalyReport] = useState<AnomalyReport | null>(null);
  const [anomaliesLoading, setAnomaliesLoading] = useState(true);
  const [anomaliesError, setAnomaliesError] = useState<string | null>(null);
  const [agentResponse, setAgentResponse] = useState<AgentQueryResponse | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const loadAnomalies = useCallback(async () => {
    setAnomaliesLoading(true);
    setAnomaliesError(null);
    try {
      // No period filter: the backend evaluates up to 500 of this user's records to establish history.
      const result = await apiClient.get<AnomalyReport>('analytics/anomalies');
      setAnomalyReport(result);
    } catch (error) {
      setAnomaliesError(error instanceof ApiError ? error.message : 'Could not load historical spending checks.');
    } finally {
      setAnomaliesLoading(false);
    }
  }, []);

  useEffect(() => { void loadAnomalies(); }, [loadAnomalies]);

  const requestAnalysis = async () => {
    if (agentLoading) return;
    setAgentLoading(true);
    setAgentError(null);
    setAgentResponse(null);
    try {
      const request: AgentQueryRequest = { prompt: PROMPTS[language] };
      const response = await apiClient.post<AgentQueryResponse, AgentQueryRequest>('agent/query', request);
      if (response.status !== 'success') {
        setAgentError(response.answer || 'The financial auditor could not complete this review. Try again.');
      } else if (!['get_monthly_expense_summary', 'get_budget_status', 'detect_spending_anomalies']
        .every((tool) => response.tools_used.includes(tool))) {
        setAgentError('The auditor did not confirm checking the summary, budget, and historical records. Please retry the review.');
      } else {
        setAgentResponse(response);
      }
    } catch (error) {
      setAgentError(error instanceof ApiError ? error.message : 'The financial auditor is unavailable. Try again.');
    } finally {
      setAgentLoading(false);
    }
  };

  const statusLabel = budgetStatus?.overall_status.replaceAll('_', ' ');

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={[styles.headerBanner, SHADOWS.card]}>
        <Text style={styles.bannerTitle}>Financial Insights</Text>
        <Text style={styles.bannerSubtitle}>Household spending review from your records</Text>
      </View>

      <Section title="Monthly spending">
        {dataLoading && !summary ? <LoadingLabel label="Loading monthly summary…" /> : summary ? (
          <View style={styles.card}>
            <Text style={styles.totalAmount}>{money(summary.total_expense_pkr)}</Text>
            <Text style={styles.mutedText}>{summary.total_transactions} recorded expense(s) · {summary.month}/{summary.year}</Text>
            {Object.keys(summary.category_breakdown).length === 0 ? (
              <Text style={styles.bodyText}>No expenses were recorded for this month.</Text>
            ) : Object.entries(summary.category_breakdown).map(([category, categoryData]) => (
              <View key={category} style={styles.dataRow}>
                <Text style={styles.bodyText}>{category} · {categoryData.transaction_count}</Text>
                <Text style={styles.rowValue}>{money(categoryData.amount_pkr)}</Text>
              </View>
            ))}
            {summary.month_over_month_comparison && (
              <Text style={styles.mutedText}>
                Compared with {summary.month_over_month_comparison.previous_period.month}/{summary.month_over_month_comparison.previous_period.year}:{' '}
                {summary.month_over_month_comparison.percentage_change === null
                  ? summary.month_over_month_comparison.comparison_status.replaceAll('_', ' ')
                  : `${summary.month_over_month_comparison.percentage_change > 0 ? '+' : ''}${summary.month_over_month_comparison.percentage_change.toFixed(1)}%`}
              </Text>
            )}
          </View>
        ) : <RetryMessage message={dataError ?? 'Monthly spending summary is unavailable.'} onRetry={onRetryData} />}
      </Section>

      <Section title="Budget concerns">
        {dataLoading && !budgetStatus ? <LoadingLabel label="Loading budget status…" /> : !budgetStatus ? (
          <RetryMessage message={dataError ?? 'Budget status is unavailable.'} onRetry={onRetryData} />
        ) : budgetStatus.overall_status === 'no_budget' ? (
          <View style={styles.card}><Text style={styles.bodyText}>No monthly budget is configured. Spending cannot be described as on track.</Text></View>
        ) : budgetStatus.overall_status === 'zero_limit' ? (
          <View style={styles.card}><Text style={styles.bodyText}>A zero-limit budget was reported. It is not treated as a healthy budget.</Text></View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.bodyText}>Overall status: {statusLabel}</Text>
            <Text style={styles.bodyText}>{money(budgetStatus.total_spent_pkr)} spent of {money(budgetStatus.total_budget_pkr)}</Text>
            <Text style={styles.mutedText}>{money(budgetStatus.total_remaining_pkr)} remaining · {budgetStatus.overall_utilization_percentage.toFixed(1)}% utilized</Text>
            {budgetStatus.overspent_categories.map((item, index) => (
              <Text key={`over-${item.budget_id ?? index}`} style={styles.concernText}>Over budget: {item.category ?? 'Uncategorized'} · {money(item.spent_pkr)} of {money(item.limit_pkr)}</Text>
            ))}
            {budgetStatus.pacing_alerts.map((item, index) => (
              <Text key={`pace-${item.budget_id ?? index}`} style={styles.concernText}>Spending ahead of pace: {item.category ?? 'Uncategorized'} · {item.utilization_percentage.toFixed(1)}% used</Text>
            ))}
            {budgetStatus.overspent_categories.length === 0 && budgetStatus.pacing_alerts.length === 0 && (
              <Text style={styles.mutedText}>No overspending or pacing alert is reported for this period.</Text>
            )}
          </View>
        )}
      </Section>

      <Section title="Historical spending checks">
        {anomaliesLoading ? <LoadingLabel label="Checking recorded expenses…" /> : anomaliesError ? (
          <RetryMessage message={anomaliesError} onRetry={() => void loadAnomalies()} />
        ) : anomalyReport ? (
          <View style={styles.card}>
            {anomalyReport.total_evaluated === 0 ? (
              <Text style={styles.bodyText}>There are no recorded expenses to assess yet.</Text>
            ) : anomalyReport.anomalies.length === 0 ? (
              <Text style={styles.bodyText}>No unusual transactions were flagged among {anomalyReport.total_evaluated} assessed record(s).</Text>
            ) : anomalyReport.anomalies.map((item) => (
              <View key={item.expense_id} style={styles.anomalyItem}>
                <Text style={styles.rowTitle}>{item.title} · {item.severity}</Text>
                <Text style={styles.bodyText}>{item.category} · {money(item.amount_pkr)} · {item.percentage_above_median.toFixed(1)}% above category median</Text>
                <Text style={styles.mutedText}>{item.explanation}</Text>
              </View>
            ))}
            {anomalyReport.insufficient_history_categories.length > 0 && (
              <View style={styles.insufficientBox}>
                <Text style={styles.rowTitle}>More history is needed</Text>
                {anomalyReport.insufficient_history_categories.map((item) => (
                  <Text key={item.category} style={styles.mutedText}>{item.category}: {item.sample_count}/{item.required_samples} records. {item.reason}</Text>
                ))}
              </View>
            )}
            <Text style={styles.disclaimer}>These checks compare household records with their own history. A price change alone does not establish national inflation or prove that a shop overcharged.</Text>
          </View>
        ) : null}
      </Section>

      <Section title="Financial auditor">
        <View style={styles.card}>
          <Text style={styles.bodyText}>Ask the auditor for a grounded review of spending, budgets, and recorded patterns.</Text>
          <View style={styles.languageRow}>
            {([
              ['english', 'English'],
              ['roman_urdu', 'Roman Urdu'],
              ['urdu', 'اردو'],
            ] as const).map(([value, label]) => (
              <TouchableOpacity
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: language === value }}
                style={[styles.languageButton, language === value && styles.languageButtonActive]}
                onPress={() => setLanguage(value)}
              >
                <Text style={[styles.languageText, language === value && styles.languageTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.auditButton} disabled={agentLoading} onPress={() => void requestAnalysis()}>
            {agentLoading ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="analytics-outline" size={18} color="#FFFFFF" />}
            <Text style={styles.auditButtonText}>{agentLoading ? 'Reviewing your records…' : 'Review my finances'}</Text>
          </TouchableOpacity>
          {!!agentError && <RetryMessage message={agentError} onRetry={() => void requestAnalysis()} />}
          {agentResponse && (
            <View style={styles.responseBox}>
              <Text style={styles.responseHeading}>Auditor’s review</Text>
              <Text style={styles.responseText}>{agentResponse.answer}</Text>
              {agentResponse.tools_used.length > 0 && (
                <Text style={styles.mutedText}>Checked: {[...new Set(agentResponse.tools_used)].map((tool) => TOOL_LABELS[tool] ?? 'Financial records').join(' · ')}</Text>
              )}
            </View>
          )}
        </View>
      </Section>
    </ScrollView>
  );
};

const Section: React.FC<React.PropsWithChildren<{ title: string }>> = ({ title, children }) => (
  <View>
    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{title}</Text></View>
    <View style={styles.sectionContent}>{children}</View>
  </View>
);

const LoadingLabel: React.FC<{ label: string }> = ({ label }) => (
  <View style={styles.loadingRow}><ActivityIndicator color={COLORS.royalBlue} /><Text style={styles.mutedText}>{label}</Text></View>
);

const RetryMessage: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <TouchableOpacity style={styles.retryBox} onPress={onRetry} accessibilityRole="button">
    <Text style={styles.errorText}>{message}</Text>
    <Text style={styles.retryText}>Tap to retry</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom, backgroundColor: COLORS.background },
  headerBanner: { backgroundColor: COLORS.deepNavy, borderRadius: RADIUS.lg, padding: SPACING.base, marginHorizontal: SPACING.base, marginTop: SPACING.base },
  bannerTitle: { fontSize: 20, fontWeight: TYPOGRAPHY.fontWeights.bold, color: '#FFFFFF' },
  bannerSubtitle: { fontSize: 12, color: 'rgba(255, 255, 255, 0.72)', marginTop: 2 },
  sectionHeader: { paddingHorizontal: SPACING.base, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  sectionTitle: { fontSize: TYPOGRAPHY.fontSizes.headline, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.charcoal },
  sectionContent: { paddingHorizontal: SPACING.base },
  card: { backgroundColor: COLORS.surfaceCard, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.surfaceBorder, ...SHADOWS.subtle },
  totalAmount: { color: COLORS.deepNavy, fontSize: 23, fontWeight: TYPOGRAPHY.fontWeights.bold, marginBottom: 3 },
  dataRow: { minHeight: 38, borderTopWidth: 1, borderTopColor: COLORS.surfaceBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowValue: { color: COLORS.charcoal, fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  rowTitle: { color: COLORS.charcoal, fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.bold, marginBottom: 3 },
  bodyText: { color: COLORS.charcoal, fontSize: 12, lineHeight: 18, marginBottom: 5 },
  mutedText: { color: COLORS.charcoalMuted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  concernText: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginTop: SPACING.sm },
  anomalyItem: { borderBottomWidth: 1, borderBottomColor: COLORS.surfaceBorder, paddingBottom: SPACING.sm, marginBottom: SPACING.sm },
  insufficientBox: { backgroundColor: COLORS.surfaceSubtle, borderRadius: RADIUS.sm, padding: SPACING.sm, marginTop: SPACING.sm },
  disclaimer: { color: COLORS.charcoalMuted, fontSize: 10, lineHeight: 15, marginTop: SPACING.md },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  retryBox: { backgroundColor: COLORS.surfaceCard, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.surfaceBorder, padding: SPACING.md },
  errorText: { color: COLORS.danger, fontSize: 12, lineHeight: 18 },
  retryText: { color: COLORS.royalBlue, fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.semibold, marginTop: SPACING.xs },
  languageRow: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.md },
  languageButton: { borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.surfaceBorder, paddingHorizontal: SPACING.sm, paddingVertical: 7, backgroundColor: COLORS.surfaceCard },
  languageButtonActive: { borderColor: COLORS.royalBlue, backgroundColor: COLORS.iceBlue },
  languageText: { color: COLORS.charcoalMuted, fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.medium },
  languageTextActive: { color: COLORS.royalBlue, fontWeight: TYPOGRAPHY.fontWeights.bold },
  auditButton: { minHeight: 44, marginTop: SPACING.md, paddingHorizontal: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.royalBlue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm },
  auditButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.bold },
  responseBox: { marginTop: SPACING.md, padding: SPACING.md, backgroundColor: COLORS.iceBlue, borderRadius: RADIUS.md, borderLeftWidth: 3, borderLeftColor: COLORS.royalBlue },
  responseHeading: { color: COLORS.deepNavy, fontSize: 14, fontWeight: TYPOGRAPHY.fontWeights.bold, marginBottom: SPACING.xs },
  responseText: { color: COLORS.charcoal, fontSize: 13, lineHeight: 20 },
});
