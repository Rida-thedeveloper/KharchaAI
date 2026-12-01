import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart, DayBarData } from '../components/BarChart';
import { DonutChart, DonutSegment } from '../components/DonutChart';
import { apiClient, ApiError } from '../services/apiClient';
import type {
  AgentQueryRequest,
  AgentQueryResponse,
  AnomalyReport,
  BudgetStatus,
  MonthlyExpenseSummary,
} from '../types/api';
import type { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedProgressBar, Breathe, FadeIn, Float, PressableScale, PulseRings, Skeleton, TypingDots } from '../motion';
import { Card, Chip, EmptyState, ErrorBanner, GradientButton, IconBadge, SectionHeader, Tag } from '../ui';
import { compactMoney, money as fmtMoney, parseDate, pick, startOfDay } from '../utils/format';
import { FONT } from '../theme/fonts';

type ReportLanguage = 'english' | 'roman_urdu' | 'urdu';

const PROMPTS: Record<ReportLanguage, string> = {
  english: 'Review my current household spending, monthly category breakdown, budget status, and historical spending anomalies. Use the available financial tools before answering. Give a concise evidence-based audit and practical recommendations only when supported by my records. Clearly state if there is no budget or insufficient history. Do not infer national inflation or shop overcharging from household price changes.',
  roman_urdu: 'Mere ghar ke is mahine ke kharchay, category wise tafseel, budget status aur purane kharchon ke anomalies ka jaiza lein. Jawab se pehle available financial tools istemal karein. Sirf mere records ki bunyaad par mukhtasar audit aur munasib mashware dein. Budget ya kafi purana data na ho to wazeh batayein. Ghar ke daamon ki tabdeeli ko national inflation ya dukandar ki overcharging ka saboot na samjhein.',
  urdu: 'میرے گھر کے اس ماہ کے اخراجات، زمرہ وار تفصیل، بجٹ کی صورتحال اور سابقہ اخراجات میں غیر معمولی تبدیلیوں کا جائزہ لیں۔ جواب دینے سے پہلے دستیاب مالیاتی ٹولز استعمال کریں۔ صرف میرے ریکارڈ کی بنیاد پر مختصر اور قابلِ عمل مشورہ دیں۔ بجٹ یا کافی سابقہ ریکارڈ نہ ہو تو واضح بتائیں۔ گھریلو قیمتوں کی تبدیلی کو قومی مہنگائی یا دکاندار کی زائد قیمت وصولی کا ثبوت نہ کہیں۔',
};

const TOOL_LABELS: Record<string, string> = {
  get_monthly_summary: 'Monthly summary',
  get_monthly_expense_summary: 'Monthly summary',
  check_budget_status: 'Budget status',
  get_budget_status: 'Budget status',
  detect_anomalies: 'Historical anomaly checks',
  detect_spending_anomalies: 'Historical anomaly checks',
  compare_mom: 'Month-over-month comparison',
  get_category_spending_trend: 'Category trends',
  set_category_budget: 'Budget configuration',
  flag_transaction: 'Flagged transaction',
};

interface InsightsScreenProps {
  summary: MonthlyExpenseSummary | null;
  budgetStatus: BudgetStatus | null;
  transactions?: Transaction[];
  dataLoading: boolean;
  dataError: string | null;
  onRetryData: () => void;
  appLanguage?: ReportLanguage;
}

const money = (amount: number) => fmtMoney(amount);

interface ParsedBlock {
  type: 'heading' | 'table' | 'bullet' | 'cta' | 'paragraph';
  text?: string;
  headers?: string[];
  rows?: string[][];
}

const InlineBold: React.FC<{ text: string; color: string; strongColor: string }> = ({ text, color, strongColor }) => {
  if (!text.includes('**')) return <Text style={[styles.inlineText, { color }]}>{text}</Text>;
  const parts = text.split('**');
  return (
    <Text style={[styles.inlineText, { color }]}>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <Text key={idx} style={[styles.boldSpan, { color: strongColor }]}>
            {part}
          </Text>
        ) : (
          <Text key={idx}>{part}</Text>
        ),
      )}
    </Text>
  );
};

const FormattedAuditorContent: React.FC<{ content: string }> = ({ content }) => {
  const { colors } = useTheme();
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const result: ParsedBlock[] = [];
    let tableBuffer: string[] = [];

    const flushTable = () => {
      if (tableBuffer.length >= 2) {
        const headerCells = tableBuffer[0].split('|').map((c) => c.trim()).filter(Boolean);
        const dataRows: string[][] = [];
        for (let i = 1; i < tableBuffer.length; i++) {
          if (tableBuffer[i].includes('---') || tableBuffer[i].replace(/\|/g, '').trim().length === 0) continue;
          const cells = tableBuffer[i].split('|').map((c) => c.trim()).filter(Boolean);
          if (cells.length > 0) dataRows.push(cells);
        }
        if (headerCells.length > 0) result.push({ type: 'table', headers: headerCells, rows: dataRows });
      }
      tableBuffer = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        flushTable();
        continue;
      }
      if (line.startsWith('|') && line.endsWith('|')) {
        tableBuffer.push(line);
        continue;
      } else {
        flushTable();
      }
      const lower = line.toLowerCase();
      if (line.startsWith('#') || line.startsWith('**###') || line.startsWith('###**')) {
        result.push({ type: 'heading', text: line.replace(/^[#*]+/, '').replace(/[*#]+$/, '').trim() });
      } else if (
        lower.includes('save kar doon') ||
        lower.includes('save kardo') ||
        lower.includes('proceed with') ||
        lower.includes('would you like') ||
        lower.includes('kya main') ||
        lower.includes('karna chahenge?') ||
        lower.includes('bas batayein')
      ) {
        result.push({ type: 'cta', text: line });
      } else if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
        result.push({ type: 'bullet', text: line.replace(/^[-*•]\s*/, '').trim() });
      } else {
        result.push({ type: 'paragraph', text: line });
      }
    }
    flushTable();
    return result;
  }, [content]);

  return (
    <View style={styles.formatted}>
      {blocks.map((b, idx) => {
        if (b.type === 'heading') {
          return (
            <Text key={idx} style={[styles.mdHeading, { color: colors.text }]}>
              {b.text}
            </Text>
          );
        }
        if (b.type === 'table' && b.headers && b.rows) {
          return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} key={idx} style={styles.tableScroll}>
              <View style={[styles.table, { borderColor: colors.border }]}>
                <View style={[styles.tableRow, { backgroundColor: colors.primarySoft }]}>
                  {b.headers.map((h, hIdx) => (
                    <Text
                      key={hIdx}
                      style={[styles.tableHeaderCell, { color: colors.primaryText }, hIdx === 0 ? { minWidth: 110 } : { minWidth: 76, textAlign: 'right' }]}
                    >
                      {h}
                    </Text>
                  ))}
                </View>
                {b.rows.map((row, rIdx) => (
                  <View key={rIdx} style={[styles.tableRow, rIdx % 2 === 1 && { backgroundColor: colors.surfaceAlt }]}>
                    {row.map((cell, cIdx) => (
                      <Text
                        key={cIdx}
                        style={[
                          styles.tableCell,
                          { color: colors.text },
                          cIdx === 0 ? { minWidth: 110, fontFamily: FONT.bold } : { minWidth: 76, textAlign: 'right' },
                        ]}
                      >
                        {cell}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        }
        if (b.type === 'bullet' && b.text) {
          return (
            <View key={idx} style={styles.bulletRow}>
              <View style={[styles.bulletDot, { backgroundColor: colors.primary }]} />
              <View style={{ flex: 1 }}>
                <InlineBold text={b.text} color={colors.textSecondary} strongColor={colors.text} />
              </View>
            </View>
          );
        }
        if (b.type === 'cta' && b.text) {
          return (
            <View key={idx} style={[styles.ctaBox, { backgroundColor: colors.saffronSoft, borderColor: `${colors.saffron}55` }]}>
              <View style={styles.ctaHeader}>
                <Ionicons name="help-circle" size={14} color={colors.saffron} />
                <Text style={[styles.ctaBadge, { color: colors.saffron }]}>AUDITOR KA SAWAL</Text>
              </View>
              <InlineBold text={b.text} color={colors.text} strongColor={colors.text} />
            </View>
          );
        }
        return (
          <View key={idx} style={styles.paragraph}>
            {b.text ? <InlineBold text={b.text} color={colors.textSecondary} strongColor={colors.text} /> : null}
          </View>
        );
      })}
    </View>
  );
};

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  summary,
  budgetStatus,
  transactions = [],
  dataLoading,
  dataError,
  onRetryData,
  appLanguage = 'roman_urdu',
}) => {
  const { colors, gradients } = useTheme();
  const [language, setLanguage] = useState<ReportLanguage>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);
  const L = (roman: string, english: string, urdu: string) => pick(appLanguage, roman, english, urdu);
  const [comparisonPeriod, setComparisonPeriod] = useState<'week' | 'month'>('week');
  const [anomalyReport, setAnomalyReport] = useState<AnomalyReport | null>(null);
  const [anomaliesLoading, setAnomaliesLoading] = useState(true);
  const [anomaliesError, setAnomaliesError] = useState<string | null>(null);
  const [agentResponse, setAgentResponse] = useState<AgentQueryResponse | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; content: string; tools_used?: string[] }>
  >([]);
  const [replyInput, setReplyInput] = useState('');

  // Compute Week vs Previous Week and Month vs Previous Month directly from user transactions
  const now = new Date();
  const currentTimestamp = now.getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * oneDayMs;

  // Week computation (last 7 days vs previous 7-14 days)
  const currentWeekTx = transactions.filter((tx) => {
    const txTime = new Date(tx.isoDate ?? tx.date).getTime();
    return !isNaN(txTime) && (currentTimestamp - txTime) <= sevenDaysMs && (currentTimestamp - txTime) >= 0;
  });
  const prevWeekTx = transactions.filter((tx) => {
    const txTime = new Date(tx.isoDate ?? tx.date).getTime();
    return !isNaN(txTime) && (currentTimestamp - txTime) > sevenDaysMs && (currentTimestamp - txTime) <= (14 * oneDayMs);
  });

  const currentWeekTotal = currentWeekTx.reduce((acc, it) => acc + it.amount, 0);
  const prevWeekTotal = prevWeekTx.reduce((acc, it) => acc + it.amount, 0);
  const weekDiff = currentWeekTotal - prevWeekTotal;
  const weekPercentChange = prevWeekTotal > 0
    ? ((weekDiff / prevWeekTotal) * 100).toFixed(1)
    : null;

  // Month computation
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;

  const currentMonthTx = transactions.filter((tx) => {
    const d = new Date(tx.isoDate ?? tx.date);
    return !isNaN(d.getTime()) && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });
  const prevMonthTx = transactions.filter((tx) => {
    const d = new Date(tx.isoDate ?? tx.date);
    return !isNaN(d.getTime()) && d.getMonth() === prevMonth && d.getFullYear() === prevMonthYear;
  });

  const currentMonthTotal = summary?.total_expense_pkr ?? currentMonthTx.reduce((acc, it) => acc + it.amount, 0);
  const prevMonthTotal = prevMonthTx.reduce((acc, it) => acc + it.amount, 0);
  const monthDiff = currentMonthTotal - prevMonthTotal;
  const monthPercentChange = prevMonthTotal > 0
    ? ((monthDiff / prevMonthTotal) * 100).toFixed(1)
    : summary?.month_over_month_comparison?.percentage_change !== undefined && summary?.month_over_month_comparison?.percentage_change !== null
    ? summary.month_over_month_comparison.percentage_change.toFixed(1)
    : null;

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

  const executeQuery = async (
    promptText: string,
    history: Array<{ role: string; content: string }>
  ) => {
    if (agentLoading) return;
    setAgentLoading(true);
    setAgentError(null);

    const userMsgId = `user-${Date.now()}`;
    setChatMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: promptText },
    ]);

    try {
      const request: AgentQueryRequest = {
        prompt: promptText,
        conversation_history: history,
      };
      const response = await apiClient.post<AgentQueryResponse, AgentQueryRequest>('agent/query', request, {
        timeoutMs: 90_000,
      });
      if (response.status !== 'success') {
        setAgentError(response.answer || 'The financial auditor could not complete this review. Try again.');
      } else {
        setAgentResponse(response);
        setChatMessages((prev) => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            role: 'assistant',
            content: response.answer,
            tools_used: response.tools_used,
          },
        ]);
        // FAURAN UPDATE: Trigger immediate live data reload from database!
        if (onRetryData) {
          onRetryData();
        }
        void loadAnomalies();
      }
    } catch (error) {
      setAgentError(error instanceof ApiError ? error.message : 'The financial auditor is unavailable. Try again.');
    } finally {
      setAgentLoading(false);
    }
  };

  const requestAnalysis = async () => {
    setChatMessages([]);
    await executeQuery(PROMPTS[language], []);
  };

  const sendUserReply = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || agentLoading) return;
    setReplyInput('');
    const history = chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    await executeQuery(trimmed, history);
  };

  // Real 7-day bars from expense dates (no placeholder values).
  const weeklyBarData: DayBarData[] = useMemo(() => {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dailyTarget = budgetStatus && budgetStatus.total_budget_pkr > 0 ? Math.round(budgetStatus.total_budget_pkr / 30) : undefined;
    const today = startOfDay(new Date()).getTime();
    const days: DayBarData[] = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = today - i * oneDayMs;
      const date = new Date(dayStart);
      const total = transactions
        .filter((tx) => {
          const d = parseDate(tx.isoDate);
          return d && startOfDay(d).getTime() === dayStart;
        })
        .reduce((sum, tx) => sum + tx.amount, 0);
      days.push({
        dayLabel: dayNames[date.getDay()],
        subLabel: `${date.getDate()} ${date.toLocaleString('en-GB', { month: 'short' })}`,
        expenseAmount: total,
        budgetAmount: dailyTarget,
        isToday: i === 0,
      });
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, budgetStatus]);

  const donutSegments: DonutSegment[] = useMemo(() => {
    if (!summary?.category_breakdown) return [];
    return Object.entries(summary.category_breakdown).map(([cat, detail]) => ({
      label: getCategoryMeta(cat).label,
      amount: detail.amount_pkr,
      percentage: summary.total_expense_pkr > 0 ? (detail.amount_pkr / summary.total_expense_pkr) * 100 : 0,
      color: getCategoryMeta(cat).color,
    }));
  }, [summary]);

  const hasBudget = !!budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';
  const statusLabel = budgetStatus?.overall_status.replaceAll('_', ' ');
  const healthColor =
    budgetStatus?.overall_status === 'exceeded' ? colors.coral : budgetStatus?.overall_status === 'near_limit' || budgetStatus?.overall_status === 'pacing_fast' ? colors.saffron : colors.mint;

  const comparison =
    comparisonPeriod === 'week'
      ? { a: 'Is hafte', b: 'Pichle hafte', aVal: currentWeekTotal, bVal: prevWeekTotal, aCount: currentWeekTx.length, bCount: prevWeekTx.length, diff: weekDiff, pct: weekPercentChange }
      : { a: 'Is mahine', b: 'Pichle mahine', aVal: currentMonthTotal, bVal: prevMonthTotal, aCount: currentMonthTx.length, bCount: prevMonthTx.length, diff: monthDiff, pct: monthPercentChange };
  const compMax = Math.max(comparison.aVal, comparison.bVal, 1);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => {
            onRetryData();
            void loadAnomalies();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* ── AI Auditor hero ─────────────────────────────────────────────── */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.heroShell, shadow(gradients.hero[0], 18, 0.45)]}>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={[styles.heroOrb, { top: -80, right: -60 }]} />
            <View style={[styles.heroOrb, { bottom: -90, left: -50, width: 160, height: 160 }]} />

            <View style={styles.heroTop}>
              <View style={styles.liveTag}>
                <View style={styles.liveDotWrap}>
                  <PulseRings size={8} color="#2EE6A6" rings={2} />
                  <View style={styles.liveDot} />
                </View>
                <Text style={styles.liveText}>AUDITOR AGENT LIVE</Text>
              </View>
              <PressableScale
                onPress={() => {
                  onRetryData();
                  void loadAnomalies();
                }}
                accessibilityLabel="Sync data"
                style={styles.syncBtn}
              >
                <Ionicons name="sync" size={14} color="#FFFFFF" />
              </PressableScale>
            </View>

            <View style={styles.heroBody}>
              <Float distance={7}>
                <View style={[styles.botFace, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="hardware-chip" size={28} color={gradients.hero[0]} />
                </View>
              </Float>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle}>{L('Aapka AI Auditor', 'Your AI Auditor', 'آپ کا اے آئی آڈیٹر')}</Text>
                <Text style={styles.heroSub}>{L('Kharchay, budget aur anomalies ka jaiza — sirf aapke records se.', 'Evidence-based review of your spending, budgets & anomalies.', 'آپ کے ریکارڈ کی بنیاد پر اخراجات اور بجٹ کا جائزہ۔')}</Text>
              </View>
            </View>

            {chatMessages.length === 0 && (
              <>
                <View style={styles.heroLangs}>
                  {([
                    ['roman_urdu', 'Roman Urdu'],
                    ['english', 'English'],
                    ['urdu', 'اردو'],
                  ] as const).map(([value, label]) => (
                    <PressableScale
                      key={value}
                      onPress={() => setLanguage(value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: language === value }}
                      style={[styles.heroLang, language === value && styles.heroLangActive]}
                    >
                      <Text style={[styles.heroLangText, language === value && { color: gradients.hero[0] }]}>{label}</Text>
                    </PressableScale>
                  ))}
                </View>
                <PressableScale
                  onPress={() => void requestAnalysis()}
                  disabled={agentLoading}
                  haptic="press"
                  scaleTo={0.96}
                  style={styles.heroCta}
                >
                  {agentLoading ? <TypingDots color={gradients.hero[0]} /> : <Ionicons name="sparkles" size={18} color={gradients.hero[0]} />}
                  <Text style={[styles.heroCtaText, { color: gradients.hero[0] }]}>{agentLoading ? 'Jaiza ho raha hai…' : 'Mera poora jaiza lo'}</Text>
                </PressableScale>
              </>
            )}
          </LinearGradient>
        </View>
      </FadeIn>

      {/* ── Chat thread ─────────────────────────────────────────────────── */}
      {chatMessages.length > 0 && (
        <View style={[styles.hPad, styles.thread]}>
          {chatMessages.map((msg) =>
            msg.role === 'user' ? (
              <FadeIn key={msg.id} from="right" style={styles.userRow}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.userBubble}>
                  <Text style={styles.userText} numberOfLines={msg.content.length > 220 ? 4 : undefined}>
                    {msg.content}
                  </Text>
                </LinearGradient>
              </FadeIn>
            ) : (
              <FadeIn key={msg.id} from="left">
                <View style={[styles.botBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={styles.botHead}>
                    <View style={[styles.botMini, { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="hardware-chip" size={13} color={colors.primary} />
                    </View>
                    <Text style={[styles.botName, { color: colors.text }]}>Financial Auditor</Text>
                    <Tag label="GROUNDED" color={colors.mint} icon="shield-checkmark" />
                  </View>
                  <FormattedAuditorContent content={msg.content} />
                  {msg.tools_used && msg.tools_used.length > 0 && (
                    <View style={styles.toolsRow}>
                      {[...new Set(msg.tools_used)].map((tool) => (
                        <Tag key={tool} label={TOOL_LABELS[tool] ?? tool} color={colors.sky} icon="construct" />
                      ))}
                    </View>
                  )}
                </View>
              </FadeIn>
            ),
          )}

          {agentLoading && (
            <FadeIn from="left">
              <View style={[styles.thinking, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Breathe>
                  <Ionicons name="hardware-chip" size={17} color={colors.primary} />
                </Breathe>
                <Text style={[styles.thinkingText, { color: colors.textSecondary }]}>Auditor tools chala raha hai</Text>
                <TypingDots color={colors.primary} />
              </View>
            </FadeIn>
          )}

          {/* Dynamic Context-Aware Quick Options */}
          {(() => {
            const lastAssistantMsg = [...chatMessages].reverse().find((m) => m.role === 'assistant')?.content.toLowerCase() || '';
            let options: Array<{ label: string; text: string; icon: any; color: string }> = [];

            if (lastAssistantMsg.includes('budget') || lastAssistantMsg.includes('change') || lastAssistantMsg.includes('tabdeeli') || lastAssistantMsg.includes('set kar')) {
              options = [
                {
                  label: L('Haan, yeh budget set karein', 'Yes, update this budget', 'ہاں، یہ بجٹ سیٹ کریں'),
                  text: 'Haan, yeh budget update kar dein.',
                  icon: 'checkmark-circle',
                  color: colors.mint,
                },
                {
                  label: L('Nahi, purana theek hai', 'No, keep current', 'نہیں، پرانا ٹھیک ہے'),
                  text: 'Nahi, maujooda budget theek hai.',
                  icon: 'close-circle',
                  color: colors.coral,
                },
                {
                  label: L('Kharche kam kaise karein?', 'How to cut spending?', 'اخراجات کیسے کم کریں؟'),
                  text: 'Is category ke kharche kam karne ke mashware dein.',
                  icon: 'bulb',
                  color: colors.saffron,
                },
              ];
            } else if (lastAssistantMsg.includes('bijli') || lastAssistantMsg.includes('electricity') || lastAssistantMsg.includes('bill')) {
              options = [
                {
                  label: L('Bijli kharcha kam karne ka hal', 'How to reduce bill', 'بجلی کا بل کیسے کم کریں'),
                  text: 'Bijli ka kharcha kam karne ke tareeqay batayein.',
                  icon: 'flash',
                  color: colors.saffron,
                },
                {
                  label: L('Pichle maheene se mawazna', 'Compare with last month', 'پچھلے ماہ سے موازنہ'),
                  text: 'Pichle maheene ke muqable mein kitna farq hai?',
                  icon: 'stats-chart',
                  color: colors.sky,
                },
                {
                  label: L('Koi anomaly hai?', 'Any anomaly detected?', 'کیا کوئی غیر معمولی خرچہ ہے؟'),
                  text: 'Kya is bill mein koi anomaly hai?',
                  icon: 'alert-circle',
                  color: colors.coral,
                },
              ];
            } else if (lastAssistantMsg.includes('rashan') || lastAssistantMsg.includes('groceries')) {
              options = [
                {
                  label: L('Rashan ki bachat tips', 'Grocery savings tips', 'راشن کی بچت کے طریقے'),
                  text: 'Rashan ke kharchay mein bachat kaise ho sakti hai?',
                  icon: 'basket',
                  color: colors.mint,
                },
                {
                  label: L('Zaroori items ka hisab', 'Check essential items', 'ضروری اشیاء کا حساب'),
                  text: 'Rashan mein zaroori items par kitna kharcha hua?',
                  icon: 'list',
                  color: colors.primaryText,
                },
              ];
            } else {
              options = [
                {
                  label: L('Top 3 kharchay dikhayein', 'Show top 3 expenses', 'سب سے بڑے ۳ اخراجات دکھائیں'),
                  text: 'Is mahine ke top 3 kharchay tafseel se batayein.',
                  icon: 'trending-up',
                  color: colors.primaryText,
                },
                {
                  label: L('Bachat ka mashwara dein', 'Give savings advice', 'بچت کا مشورہ دیں'),
                  text: 'Agay ke dino ke liye bachat ka mashwara dein.',
                  icon: 'sparkles',
                  color: colors.mint,
                },
                {
                  label: L('Agla mahina plan karein', 'Plan next month', 'اگلا مہینہ پلان کریں'),
                  text: 'Agla mahina plan karne ke liye target budget kya ho?',
                  icon: 'calendar',
                  color: colors.sky,
                },
              ];
            }

            return (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickReplies}>
                {options.map((opt) => (
                  <Chip
                    key={opt.label}
                    label={opt.label}
                    icon={opt.icon}
                    color={opt.color}
                    disabled={agentLoading}
                    onPress={() => void sendUserReply(opt.text)}
                  />
                ))}
              </ScrollView>
            );
          })()}

          <View style={[styles.replyBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              style={[styles.replyInput, { color: colors.text }]}
              placeholder="Apna jawab likhein ya sawal poochein…"
              placeholderTextColor={colors.placeholder}
              value={replyInput}
              onChangeText={setReplyInput}
              onSubmitEditing={() => void sendUserReply(replyInput)}
              editable={!agentLoading}
            />
            <PressableScale
              disabled={!replyInput.trim() || agentLoading}
              onPress={() => void sendUserReply(replyInput)}
              haptic="press"
              accessibilityLabel="Send"
              style={styles.sendBtn}
            >
              <LinearGradient colors={gradients.brand} style={styles.sendGradient}>
                <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
              </LinearGradient>
            </PressableScale>
          </View>

          <PressableScale
            disabled={agentLoading}
            onPress={() => {
              setChatMessages([]);
              setAgentResponse(null);
            }}
            style={styles.resetBtn}
          >
            <Ionicons name="refresh" size={13} color={colors.textTertiary} />
            <Text style={[styles.resetText, { color: colors.textTertiary }]}>Naya jaiza shuru karein</Text>
          </PressableScale>
        </View>
      )}

      {!!agentError && (
        <FadeIn style={[styles.hPad, { marginTop: SPACING.md }]}>
          <ErrorBanner message={agentError} onRetry={() => void requestAnalysis()} />
        </FadeIn>
      )}

      {/* ── This week ───────────────────────────────────────────────────── */}
      <SectionHeader title={L('Is hafte ka kharcha', 'This week', 'اس ہفتے کا خرچہ')} subtitle={L('Pichle 7 din · tap karein tafseel ke liye', 'Last 7 days · tap a bar for details', 'گزشتہ 7 دن · تفصیل کے لیے دبائیں')} />
      <FadeIn delay={100} style={styles.hPad}>
        <Card>
          <View style={styles.cardTopRow}>
            <View>
              <Text style={[styles.kicker, { color: colors.textTertiary }]}>7 DIN KA TOTAL</Text>
              <Text style={[styles.bigValue, NUMERIC, { color: colors.text }]}>{money(currentWeekTotal)}</Text>
            </View>
            {weekPercentChange !== null && (
              <Tag
                label={`${Number(weekPercentChange) > 0 ? '▲' : '▼'} ${Math.abs(Number(weekPercentChange))}%`}
                color={Number(weekPercentChange) > 0 ? colors.coral : colors.mint}
              />
            )}
          </View>
          <BarChart data={weeklyBarData} maxHeight={150} />
        </Card>
      </FadeIn>

      {/* ── Monthly breakdown ───────────────────────────────────────────── */}
      <SectionHeader title={L('Mahana tafseel', 'Monthly breakdown', 'ماہانہ تفصیل')} subtitle={summary ? `${summary.total_transactions} ${L('kharchay', 'expenses', 'اخراجات')} · ${summary.month}/${summary.year}` : undefined} />
      <FadeIn delay={140} style={styles.hPad}>
        <Card>
          {dataLoading && !summary ? (
            <Skeleton height={150} color={colors.surfaceAlt} />
          ) : !summary ? (
            <ErrorBanner message={dataError ?? 'Monthly spending summary is unavailable.'} onRetry={onRetryData} />
          ) : donutSegments.length === 0 ? (
            <EmptyState compact icon="pie-chart" title="Is mahine koi kharcha nahi" message="Kharchay add hotay hi yahan chart ban jaye ga." />
          ) : (
            <>
              <DonutChart segments={donutSegments} totalAmount={summary.total_expense_pkr} size={140} strokeWidth={17} centerLabel="Is mahine" />
              <View style={[styles.catList, { borderTopColor: colors.border }]}>
                {Object.entries(summary.category_breakdown)
                  .sort((a, b) => b[1].amount_pkr - a[1].amount_pkr)
                  .map(([category, data], index) => {
                    const meta = getCategoryMeta(category);
                    return (
                      <View key={category} style={styles.catRow}>
                        <IconBadge icon={meta.icon} gradient={meta.gradient} size={32} />
                        <View style={{ flex: 1 }}>
                          <View style={styles.catTop}>
                            <Text style={[styles.catName, { color: colors.text }]}>{meta.label}</Text>
                            <Text style={[styles.catAmount, NUMERIC, { color: colors.text }]}>{money(data.amount_pkr)}</Text>
                          </View>
                          <AnimatedProgressBar
                            progress={summary.total_expense_pkr > 0 ? data.amount_pkr / summary.total_expense_pkr : 0}
                            colors={meta.gradient}
                            trackColor={colors.surfaceAlt}
                            height={6}
                            delay={200 + index * 80}
                            style={{ marginTop: 6 }}
                          />
                          <Text style={[styles.catCount, { color: colors.textTertiary }]}>{data.transaction_count} kharchay</Text>
                        </View>
                      </View>
                    );
                  })}
              </View>
              {summary.month_over_month_comparison && (
                <Text style={[styles.mutedText, { color: colors.textTertiary }]}>
                  {summary.month_over_month_comparison.previous_period.month}/{summary.month_over_month_comparison.previous_period.year} ke muqable mein:{' '}
                  {summary.month_over_month_comparison.percentage_change === null
                    ? summary.month_over_month_comparison.comparison_status.replaceAll('_', ' ')
                    : `${summary.month_over_month_comparison.percentage_change > 0 ? '+' : ''}${summary.month_over_month_comparison.percentage_change.toFixed(1)}%`}
                </Text>
              )}
            </>
          )}
        </Card>
      </FadeIn>

      {/* ── Budget health ───────────────────────────────────────────────── */}
      <SectionHeader title={L('Budget ki sehat', 'Budget health', 'بجٹ کی صورتحال')} />
      <FadeIn delay={180} style={styles.hPad}>
        {dataLoading && !budgetStatus ? (
          <Skeleton height={110} radius={RADIUS.xl} color={colors.surface} />
        ) : !budgetStatus ? (
          <ErrorBanner message={dataError ?? 'Budget status is unavailable.'} onRetry={onRetryData} />
        ) : !hasBudget ? (
          <Card tone="saffron">
            <View style={styles.healthHead}>
              <Text style={{ fontFamily: FONT.regular, fontSize: 26 }}>🎯</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.healthTitle, { color: colors.text }]}>
                  {budgetStatus.overall_status === 'zero_limit' ? 'Budget limit zero hai' : 'Abhi budget set nahi'}
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, marginTop: 2 }]}>
                  {budgetStatus.overall_status === 'zero_limit'
                    ? 'A zero-limit budget is not treated as healthy.'
                    : 'Budget ke baghair “on track” nahi kaha ja sakta. Auditor se suggested budget poochein!'}
                </Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card>
            <View style={styles.healthHead}>
              <View style={[styles.healthBadge, { backgroundColor: `${healthColor}22` }]}>
                <Ionicons name={budgetStatus.overall_status === 'exceeded' ? 'flame' : budgetStatus.overall_status === 'on_track' ? 'happy' : 'alert'} size={22} color={healthColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.healthTitle, { color: colors.text, textTransform: 'capitalize' }]}>{statusLabel}</Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  {money(budgetStatus.total_spent_pkr)} / {money(budgetStatus.total_budget_pkr)} · {money(budgetStatus.total_remaining_pkr)} baqi
                </Text>
              </View>
              <Text style={[styles.healthPct, NUMERIC, { color: healthColor }]}>{Math.round(budgetStatus.overall_utilization_percentage)}%</Text>
            </View>
            <AnimatedProgressBar
              progress={budgetStatus.overall_utilization_percentage / 100}
              colors={budgetStatus.overall_status === 'exceeded' ? gradients.coral : budgetStatus.overall_status === 'on_track' ? gradients.mint : gradients.saffron}
              trackColor={colors.surfaceAlt}
              style={{ marginTop: SPACING.md }}
            />
            {budgetStatus.overspent_categories.map((item, index) => (
              <View key={`over-${item.budget_id ?? index}`} style={[styles.alertRow, { backgroundColor: colors.coralSoft }]}>
                <Ionicons name="flame" size={14} color={colors.coral} />
                <Text style={[styles.alertText, { color: colors.coral }]}>
                  {item.category ?? 'Uncategorized'} budget se bahar · {money(item.spent_pkr)} / {money(item.limit_pkr)}
                </Text>
              </View>
            ))}
            {budgetStatus.pacing_alerts.map((item, index) => (
              <View key={`pace-${item.budget_id ?? index}`} style={[styles.alertRow, { backgroundColor: colors.saffronSoft }]}>
                <Ionicons name="speedometer" size={14} color={colors.saffron} />
                <Text style={[styles.alertText, { color: colors.saffron }]}>
                  {item.category ?? 'Uncategorized'} tez chal raha hai · {item.utilization_percentage.toFixed(1)}% used
                </Text>
              </View>
            ))}
            {budgetStatus.overspent_categories.length === 0 && budgetStatus.pacing_alerts.length === 0 && (
              <View style={[styles.alertRow, { backgroundColor: colors.mintSoft }]}>
                <Ionicons name="checkmark-circle" size={14} color={colors.mint} />
                <Text style={[styles.alertText, { color: colors.mint }]}>Koi overspending ya pacing alert nahi — shabash! ✨</Text>
              </View>
            )}
          </Card>
        )}
      </FadeIn>

      {/* ── Comparison ──────────────────────────────────────────────────── */}
      <SectionHeader title={L('Muqabla', 'Comparison', 'موازنہ')} subtitle={L('Pehle vs ab', 'Previous vs current', 'پہلے بمقابلہ اب')} />
      <FadeIn delay={200} style={styles.hPad}>
        <Card>
          <View style={[styles.toggle, { backgroundColor: colors.surfaceAlt }]}>
            {(['week', 'month'] as const).map((period) => (
              <PressableScale
                key={period}
                onPress={() => setComparisonPeriod(period)}
                style={[styles.toggleBtn, comparisonPeriod === period && { backgroundColor: colors.surfaceRaised }]}
              >
                <Text style={[styles.toggleText, { color: comparisonPeriod === period ? colors.text : colors.textTertiary }]}>
                  {period === 'week' ? 'Hafta' : 'Mahina'}
                </Text>
              </PressableScale>
            ))}
          </View>

          {[
            { label: comparison.a, value: comparison.aVal, count: comparison.aCount, gradient: gradients.brand },
            { label: comparison.b, value: comparison.bVal, count: comparison.bCount, gradient: [colors.textTertiary, colors.textTertiary] as [string, string] },
          ].map((row, index) => (
            <View key={`${comparisonPeriod}-${row.label}`} style={styles.compRow}>
              <View style={styles.compTop}>
                <Text style={[styles.compLabel, { color: colors.textSecondary }]}>{row.label}</Text>
                <Text style={[styles.compValue, NUMERIC, { color: colors.text }]}>{money(row.value)}</Text>
              </View>
              <AnimatedProgressBar progress={row.value / compMax} colors={row.gradient} trackColor={colors.surfaceAlt} height={10} delay={index * 120} />
              <Text style={[styles.catCount, { color: colors.textTertiary }]}>{row.count} kharchay</Text>
            </View>
          ))}

          <View style={[styles.diffBox, { backgroundColor: comparison.diff > 0 ? colors.coralSoft : colors.mintSoft }]}>
            <Text style={{ fontFamily: FONT.regular, fontSize: 18 }}>{comparison.diff > 0 ? '📈' : comparison.diff < 0 ? '📉' : '➖'}</Text>
            <Text style={[styles.diffText, { color: comparison.diff > 0 ? colors.coral : colors.mint }]}>
              {comparison.diff > 0
                ? `${compactMoney(comparison.diff)} zyada kharch hua`
                : comparison.diff < 0
                ? `${compactMoney(Math.abs(comparison.diff))} ki bachat!`
                : 'Bilkul barabar'}
              {comparison.pct !== null ? ` (${Number(comparison.pct) > 0 ? '+' : ''}${comparison.pct}%)` : ' · pehle ka data nahi'}
            </Text>
          </View>
        </Card>
      </FadeIn>

      {/* ── Anomalies ───────────────────────────────────────────────────── */}
      <SectionHeader title={L('Ajeeb kharchay', 'Unusual spending', 'غیر معمولی اخراجات')} subtitle={L('Aapki apni history se muqabla', 'Compared against your own history', 'آپ کے سابقہ ریکارڈ سے موازنہ')} />
      <FadeIn delay={220} style={styles.hPad}>
        {anomaliesLoading ? (
          <Skeleton height={90} radius={RADIUS.xl} color={colors.surface} />
        ) : anomaliesError ? (
          <ErrorBanner message={anomaliesError} onRetry={() => void loadAnomalies()} />
        ) : anomalyReport ? (
          <Card>
            {anomalyReport.total_evaluated === 0 ? (
              <EmptyState compact icon="search" gradient={gradients.sky} title="Abhi check karne ko kuch nahi" message="Kharchay record hon ge to yahan pattern nazar aayein ge." />
            ) : anomalyReport.anomalies.length === 0 ? (
              <View style={styles.healthHead}>
                <Text style={{ fontFamily: FONT.regular, fontSize: 26 }}>✅</Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, flex: 1 }]}>
                  {anomalyReport.total_evaluated} records check kiye — koi ajeeb kharcha nahi mila.
                </Text>
              </View>
            ) : (
              anomalyReport.anomalies.map((item) => {
                const meta = getCategoryMeta(item.category);
                return (
                  <View key={item.expense_id} style={[styles.anomaly, { borderColor: colors.border }]}>
                    <IconBadge icon={meta.icon} gradient={meta.gradient} size={36} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.catTop}>
                        <Text style={[styles.catName, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
                        <Tag label={item.severity.toUpperCase()} color={item.severity === 'high' || item.severity === 'critical' ? colors.coral : colors.saffron} />
                      </View>
                      <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                        {money(item.amount_pkr)} · median se {item.percentage_above_median.toFixed(0)}% zyada
                      </Text>
                      <Text style={[styles.catCount, { color: colors.textTertiary }]}>{item.explanation}</Text>
                    </View>
                  </View>
                );
              })
            )}
            {anomalyReport.insufficient_history_categories.length > 0 && (
              <View style={[styles.historyBox, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.catName, { color: colors.text }]}>Thori aur history chahiye</Text>
                {anomalyReport.insufficient_history_categories.map((item) => (
                  <View key={item.category} style={styles.historyRow}>
                    <Text style={[styles.catCount, { color: colors.textSecondary, flex: 1 }]}>{getCategoryMeta(item.category).label}</Text>
                    <AnimatedProgressBar progress={item.sample_count / Math.max(1, item.required_samples)} colors={gradients.sky} trackColor={colors.surface} height={6} style={{ width: 80 }} />
                    <Text style={[styles.catCount, NUMERIC, { color: colors.textTertiary, width: 34, textAlign: 'right' }]}>
                      {item.sample_count}/{item.required_samples}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            <Text style={[styles.disclaimer, { color: colors.textTertiary }]}>
              Ye checks sirf aapke ghar ke records ko unki apni history se milate hain. Kisi cheez ka daam badalna national inflation ya dukandar ki zyadati ka saboot nahi.
            </Text>
          </Card>
        ) : null}
      </FadeIn>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: { marginHorizontal: SPACING.lg },

  // hero
  heroShell: { borderRadius: RADIUS.xxl },
  hero: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(10,8,30,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  liveDotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2EE6A6' },
  liveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: FONT.black,
    letterSpacing: 1,
  },
  syncBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.base,
    marginTop: SPACING.lg,
  },
  botFace: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botEmoji: { fontFamily: FONT.regular, fontSize: 34 },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontFamily: FONT.black,
    letterSpacing: -0.5,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
    fontFamily: FONT.medium,
  },
  heroLangs: {
    flexDirection: 'row',
    gap: 6,
    marginTop: SPACING.lg,
  },
  heroLang: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroLangActive: { backgroundColor: '#FFFFFF' },
  heroLangText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FONT.heavy,
  },
  heroCta: {
    marginTop: SPACING.md,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  heroCtaText: {
    fontSize: 15.5,
    fontFamily: FONT.black,
  },

  // thread
  thread: { marginTop: SPACING.lg, gap: SPACING.md },
  userRow: { alignItems: 'flex-end' },
  userBubble: {
    maxWidth: '86%',
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.xl,
    borderBottomRightRadius: 6,
  },
  userText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: FONT.semibold,
  },
  botBubble: {
    borderWidth: 1,
    borderRadius: RADIUS.xl,
    borderTopLeftRadius: 6,
    padding: SPACING.base,
  },
  botHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  botMini: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botName: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FONT.heavy,
  },
  toolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: SPACING.md,
  },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.xl,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  thinkingText: {
    fontSize: 12.5,
    fontFamily: FONT.bold,
  },
  quickReplies: { gap: SPACING.sm },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingLeft: SPACING.base,
    padding: 5,
  },
  replyInput: {
    fontFamily: FONT.regular,
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
    minWidth: 0,
  },
  sendBtn: { width: 40, height: 40, borderRadius: 20 },
  sendGradient: {
    flex: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  resetText: {
    fontSize: 12,
    fontFamily: FONT.bold,
  },

  // markdown
  formatted: { gap: 6 },
  inlineText: { fontFamily: FONT.regular, fontSize: 13.5, lineHeight: 20 },
  boldSpan: { fontFamily: FONT.heavy },
  mdHeading: {
    fontSize: 15,
    fontFamily: FONT.black,
    marginTop: 6,
  },
  paragraph: {},
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  ctaBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: 4,
  },
  ctaHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  ctaBadge: { fontSize: 10, fontFamily: FONT.black, letterSpacing: 0.8 },
  tableScroll: { marginVertical: 4 },
  table: { borderWidth: 1, borderRadius: RADIUS.sm, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', paddingVertical: 7, paddingHorizontal: 10, gap: 10 },
  tableHeaderCell: { fontSize: 11.5, fontFamily: FONT.black },
  tableCell: { fontFamily: FONT.regular, fontSize: 12 },

  // cards
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  kicker: {
    fontSize: 10,
    fontFamily: FONT.black,
    letterSpacing: 1,
  },
  bigValue: {
    fontSize: 24,
    fontFamily: FONT.black,
    letterSpacing: -0.6,
    marginTop: 2,
  },
  catList: {
    borderTopWidth: 1,
    marginTop: SPACING.base,
    paddingTop: SPACING.base,
    gap: SPACING.md,
  },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catName: { fontSize: 13.5, fontFamily: FONT.heavy, flexShrink: 1 },
  catAmount: { fontSize: 13.5, fontFamily: FONT.heavy },
  catCount: { fontSize: 11, fontFamily: FONT.semibold, marginTop: 4 },
  mutedText: { fontFamily: FONT.regular, fontSize: 12.5, lineHeight: 18, marginTop: SPACING.sm },
  healthHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  healthBadge: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  healthTitle: { fontSize: 16, fontFamily: FONT.black },
  healthPct: { fontSize: 22, fontFamily: FONT.black },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginTop: SPACING.sm,
  },
  alertText: { flex: 1, fontSize: 12, fontFamily: FONT.bold },
  toggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.full,
    padding: 4,
    marginBottom: SPACING.base,
  },
  toggleBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  toggleText: { fontSize: 12.5, fontFamily: FONT.heavy },
  compRow: { marginBottom: SPACING.md },
  compTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  compLabel: { fontSize: 12.5, fontFamily: FONT.bold },
  compValue: { fontSize: 14, fontFamily: FONT.black },
  diffBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  diffText: { flex: 1, fontSize: 13, fontFamily: FONT.heavy },
  anomaly: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  historyBox: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: 6,
  },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  disclaimer: {
    fontFamily: FONT.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: SPACING.md,
    fontStyle: 'italic',
  },
});
