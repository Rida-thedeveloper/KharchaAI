import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart, DayBarData } from '../components/BarChart';
import { DonutChart, DonutSegment } from '../components/DonutChart';
import { RobotIcon } from '../components/RobotIcon';
import { apiClient, ApiError } from '../services/apiClient';
import type {
  AgentQueryRequest,
  AgentQueryResponse,
  AnomalyReport,
  Budget,
  BudgetStatus,
  ExpenseCategory as ApiExpenseCategory,
  MonthlyExpenseSummary,
  VoiceExpenseParseResponse,
} from '../types/api';
import type { VoiceExpenseSaveInput } from '../components/VoiceModal';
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
  roman_urdu: 'Mere ghar ke is mahine ke kharchay, category wise tafseel, budget status aur purane kharchon ke anomalies ka jaiza lein. Jawab se pehle available financial tools istemal karein. ZARURI HIDAYAT: Apna poora jawab, tamam headings (jaise Khulasa, Aham Nataij, Budget ki Sehat, Anomalies, Mahana Mawazna), table headers aur har jumla SIRF Roman Urdu mein likhein — English headings ya English paragraphs bilkul mat likhein.',
  urdu: 'میرے گھر کے اس ماہ کے اخراجات، زمرہ وار تفصیل، بجٹ کی صورتحال اور سابقہ اخراجات میں غیر معمولی تبدیلیوں کا جائزہ لیں۔ جواب دینے سے پہلے دستیاب مالیاتی ٹولز استعمال کریں۔ اہم ہدایت: اپنا مکمل جواب، تمام سرخیاں، ٹیبل ہیڈرز اور ہر جملہ صرف اور صرف خالص اردو رسم الخط (اردو) میں لکھیں۔ انگریزی الفاظ، انگریزی سرخیاں یا انگریزی جملے بالکل استعمال نہ کریں۔',
};

const TOOL_LABELS_BY_LANG: Record<ReportLanguage, Record<string, string>> = {
  english: {
    get_monthly_summary: 'Monthly summary',
    get_monthly_expense_summary: 'Monthly summary',
    check_budget_status: 'Budget status',
    get_budget_status: 'Budget status',
    detect_anomalies: 'Anomaly checks',
    detect_spending_anomalies: 'Anomaly checks',
    compare_mom: 'MoM comparison',
    get_category_spending_trend: 'Category trends',
    set_category_budget: 'Budget updated',
    flag_transaction: 'Flagged item',
    list_expenses: 'Transactions list',
    add_expense: 'Expense added',
    delete_expense: 'Expense deleted',
    delete_budget: 'Budget deleted',
  },
  roman_urdu: {
    get_monthly_summary: 'Mahana khulasa',
    get_monthly_expense_summary: 'Mahana khulasa',
    check_budget_status: 'Budget ki surat-e-haal',
    get_budget_status: 'Budget ki surat-e-haal',
    detect_anomalies: 'Anomalies jaanch',
    detect_spending_anomalies: 'Anomalies jaanch',
    compare_mom: 'Mahana mawazna',
    get_category_spending_trend: 'Category rujhan',
    set_category_budget: 'Budget update',
    flag_transaction: 'Flagged kharcha',
    list_expenses: 'Kharchon ki list',
    add_expense: 'Kharcha shamil',
    delete_expense: 'Kharcha hata diya',
    delete_budget: 'Budget hata diya',
  },
  urdu: {
    get_monthly_summary: 'ماہانہ خلاصہ',
    get_monthly_expense_summary: 'ماہانہ خلاصہ',
    check_budget_status: 'بجٹ کی صورتحال',
    get_budget_status: 'بجٹ کی صورتحال',
    detect_anomalies: 'غیر معمولی اخراجات کی جانچ',
    detect_spending_anomalies: 'غیر معمولی اخراجات کی جانچ',
    compare_mom: 'ماہانہ موازنہ',
    get_category_spending_trend: 'زمرے کا رجحان',
    set_category_budget: 'بجٹ ترتیب',
    flag_transaction: 'نشان زد خرچہ',
    list_expenses: 'اخراجات کی فہرست',
    add_expense: 'خرچہ شامل',
    delete_expense: 'خرچہ حذف',
    delete_budget: 'بجٹ حذف',
  },
};

interface InsightsScreenProps {
  summary: MonthlyExpenseSummary | null;
  budgetStatus: BudgetStatus | null;
  transactions?: Transaction[];
  budgets?: Budget[];
  dataLoading: boolean;
  dataError: string | null;
  onRetryData: () => void;
  onAddExpense?: (
    expense: VoiceExpenseSaveInput,
    options?: { silent?: boolean; batchCount?: number },
  ) => Promise<void> | void;
  onDeleteExpense?: (transaction: Transaction) => Promise<void> | void;
  onSaveBudget?: (
    category: ApiExpenseCategory,
    monthlyLimit: number,
    existingBudget?: Budget,
  ) => Promise<void> | void;
  onDeleteBudget?: (budget: Budget) => Promise<void> | void;
  appLanguage?: ReportLanguage;
}

const CATEGORY_PATTERNS: Array<{ category: ApiExpenseCategory; pattern: RegExp }> = [
  { category: 'Groceries', pattern: /\b(grocer(?:y|ies)|rashan|sauda|sabzi|atta|doodh|dahi|cheeni|chawal)\b|راشن|سبزی/i },
  { category: 'Electricity', pattern: /\b(electricity|bijli|k-?electric|wapda|lesco|iesco)\b|بجلی/i },
  { category: 'Gas', pattern: /\b(gas|sui\s*gas|ssgc|sngpl|cylinder)\b|گیس/i },
  { category: 'Water', pattern: /\b(water|paani|pani|tanker)\b|پانی/i },
  { category: 'Fuel & Transport', pattern: /\b(fuel|petrol|diesel|cng|transport|uber|careem|indrive|rikshaw|bus|metro)\b|پیٹرول|سفر/i },
  { category: 'Education', pattern: /\b(education|taleem|ta'leem|school|college|university|tuition|fees)\b|تعلیم|فیس/i },
  { category: 'Healthcare', pattern: /\b(health(?:care)?|medical|dawai|medicine|doctor|hospital|pharmacy|clinic)\b|دوائی|علاج/i },
  { category: 'Home Maintenance', pattern: /\b(maintenance|repair|ghar|plumber|electrician|painter|kiraya|rent)\b|مرمت|کرایہ/i },
  { category: 'Entertainment', pattern: /\b(entertainment|tafreeh|movie|cinema|outing|game)\b|تفریح/i },
  { category: 'Other', pattern: /\b(other|mutafarriq|misc)\b|متفرق/i },
];

const resolveApiCategoryFromText = (text: string): ApiExpenseCategory | null => {
  for (const entry of CATEGORY_PATTERNS) {
    if (entry.pattern.test(text)) return entry.category;
  }
  return null;
};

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

const FormattedAuditorContent: React.FC<{ content: string; language: ReportLanguage }> = ({ content, language }) => {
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
        lower.includes('bas batayein') ||
        line.includes('کیا میں') ||
        line.includes('محفوظ کر دوں') ||
        line.includes('چاہیں گے؟')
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
                <Text style={[styles.ctaBadge, { color: colors.saffron }]}>
                  {pick(language, 'AUDITOR KA SAWAL', 'AUDITOR QUESTION', 'آڈیٹر کا سوال')}
                </Text>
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
  budgets = [],
  dataLoading,
  dataError,
  onRetryData,
  onAddExpense,
  onDeleteExpense,
  onSaveBudget,
  onDeleteBudget,
  appLanguage = 'roman_urdu',
}) => {
  const { colors, gradients } = useTheme();
  const [language, setLanguage] = useState<ReportLanguage>(appLanguage);
  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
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

  const tryExecuteDirectChatAction = async (
    rawPrompt: string,
  ): Promise<{ answer: string; tools_used: string[] } | null> => {
    const trimmed = rawPrompt.trim();
    const lower = trimmed.toLowerCase();

    // Never intercept analytical questions or full audit prompts
    if (
      trimmed.includes('ZARURI HIDAYAT') ||
      trimmed.includes('اہم ہدایت') ||
      /\?|\b(kya|kitna|kitni|kaun|kaunsa|batao|batayein|show|top|list|summary|audit|compare|explain|kyun)\b|کیوں|کتنا|بتائیں/i.test(lower)
    ) {
      return null;
    }

    const isBudgetIntent = /\b(budget|limit)\b|بجٹ/i.test(lower);
    const isDeleteIntent = /\b(delete|remove|hata|hatao|hatado|nikal|cancel)\b|حذف|ہٹا/i.test(lower);
    const isAddExpenseIntent =
      !isBudgetIntent &&
      !isDeleteIntent &&
      (/\b(add|kharch|kharcha|spent|dalwaya|khareeda|khareed|shamil|likh|record|liya|diya|diye|kiya|kiye|bhar|bhara)\b|خرچ|شامل/i.test(lower)) &&
      /\d+/.test(lower);

    // 1. Delete Budget
    if (isBudgetIntent && isDeleteIntent && onDeleteBudget) {
      const cat = resolveApiCategoryFromText(trimmed);
      const targetBudget = cat
        ? budgets.find((b) => b.category === cat)
        : budgets.length === 1
        ? budgets[0]
        : undefined;
      if (!targetBudget) {
        return {
          answer: L(
            'Mujhe is category ka koi active budget nahi mila. Baraye meherbani category ka naam likhein (jaise: "Groceries ka budget hata do").',
            'I could not find an active budget for that category. Please specify the category name (e.g., "Delete Groceries budget").',
            'اس زمرے کا کوئی فعال بجٹ نہیں ملا۔ براہ کرم زمرے کا نام لکھیں۔',
          ),
          tools_used: ['delete_budget'],
        };
      }
      await onDeleteBudget(targetBudget);
      return {
        answer: L(
          `**${targetBudget.category}** ka budget (Rs ${targetBudget.monthly_limit.toLocaleString()}) hata diya gaya hai aur app mein sab jagah update ho gaya hai.`,
          `Removed the **${targetBudget.category}** budget (Rs ${targetBudget.monthly_limit.toLocaleString()}) and updated your dashboard.`,
          `**${targetBudget.category}** کا بجٹ (Rs ${targetBudget.monthly_limit.toLocaleString()}) حذف کر دیا گیا ہے اور تمام اسکرینز پر اپ ڈیٹ ہو گیا ہے۔`,
        ),
        tools_used: ['delete_budget'],
      };
    }

    // 2. Set / Update Budget
    if (isBudgetIntent && /\d+/.test(lower) && onSaveBudget) {
      const numMatch = trimmed.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
      const limitVal = numMatch ? Number(numMatch[1]) : 0;
      const cat = resolveApiCategoryFromText(trimmed) ?? (budgets.length === 1 ? (budgets[0].category as ApiExpenseCategory) : null);
      if (limitVal > 0 && cat) {
        const existing = budgets.find((b) => b.category === cat);
        await onSaveBudget(cat, limitVal, existing);
        return {
          answer: L(
            `**${cat}** ka mahana budget **Rs ${limitVal.toLocaleString()}** par ${existing ? 'update' : 'set'} kar diya gaya hai. Dashboard aur Budget section foran update ho gaye hain.`,
            `${existing ? 'Updated' : 'Set'} your monthly **${cat}** budget to **Rs ${limitVal.toLocaleString()}**. Your dashboard and budget tracker are now synced.`,
            `**${cat}** کا ماہانہ بجٹ **Rs ${limitVal.toLocaleString()}** مقرر کر دیا گیا ہے۔ ڈیش بورڈ اور بجٹ سیکشن اپ ڈیٹ ہو گئے ہیں۔`,
          ),
          tools_used: ['set_category_budget'],
        };
      }
    }

    // 3. Delete Expense
    if (!isBudgetIntent && isDeleteIntent && onDeleteExpense) {
      if (transactions.length === 0) {
        return {
          answer: L(
            'Abhi koi kharcha maujood nahi hai jise delete kiya ja sake.',
            'There are no expenses right now to delete.',
            'اس وقت حذف کرنے کے لیے کوئی خرچہ موجود نہیں ہے۔',
          ),
          tools_used: ['delete_expense'],
        };
      }
      const isLast = /\b(last|latest|aakhri|akhri|recent|taza)\b|آخری/i.test(lower);
      let targetTx: Transaction | undefined = isLast ? transactions[0] : undefined;
      if (!targetTx) {
        const stopWords = new Set(['delete', 'remove', 'hata', 'hatao', 'hatado', 'nikal', 'cancel', 'ye', 'yeh', 'mera', 'meri', 'ka', 'ki', 'ko', 'expense', 'kharcha', 'transaction', 'kardo', 'karo', 'do', 'please']);
        const tokens = lower.split(/\s+/).filter((t) => t.length >= 2 && !stopWords.has(t));
        targetTx = transactions.find((tx) => {
          const hay = `${tx.title} ${tx.merchant ?? ''} ${tx.amount}`.toLowerCase();
          return tokens.some((tok) => hay.includes(tok));
        });
      }
      if (!targetTx) {
        return {
          answer: L(
            'Kaunsa kharcha hatana hai? Baraye meherbani kharchay ka naam likhein (jaise: "Burger wala kharcha hata do" ya "aakhri kharcha delete kardo").',
            'Which expense should I delete? Please mention its name (e.g., "Delete Burger expense" or "Delete last expense").',
            'کون سا خرچہ حذف کرنا ہے؟ براہ کرم خرچے کا نام لکھیں (مثلاً: "آخری خرچہ حذف کر دیں")۔',
          ),
          tools_used: ['delete_expense'],
        };
      }
      await onDeleteExpense(targetTx);
      return {
        answer: L(
          `Kharcha **${targetTx.title}** (Rs ${targetTx.amount.toLocaleString()}) database se delete kar diya gaya hai aur Home, Kharchay aur Graphs update ho gaye hain.`,
          `Deleted **${targetTx.title}** (Rs ${targetTx.amount.toLocaleString()}) from your records and refreshed Home, Expenses, and Graphs.`,
          `خرچہ **${targetTx.title}** (Rs ${targetTx.amount.toLocaleString()}) حذف کر دیا گیا ہے اور تمام اسکرینز اپ ڈیٹ ہو گئی ہیں۔`,
        ),
        tools_used: ['delete_expense'],
      };
    }

    // 4. Add Expense from natural language (Roman Urdu / Urdu / English)
    if (isAddExpenseIntent && onAddExpense) {
      const parsed = await apiClient.post<VoiceExpenseParseResponse, { roman_urdu_text: string }>(
        'expenses/voice/parse-text',
        { roman_urdu_text: trimmed },
      );
      const validItems = (parsed.expenses ?? []).filter(
        (item): item is typeof item & { amount: number } =>
          typeof item.amount === 'number' && item.amount > 0,
      );
      const itemsToSave: VoiceExpenseSaveInput[] =
        validItems.length > 0
          ? validItems.map((item) => ({
              title: (item.title ?? '').trim() || trimmed.slice(0, 60),
              amount: item.amount,
              category: item.category,
              merchant: item.merchant ?? null,
            }))
          : typeof parsed.amount === 'number' && parsed.amount > 0
          ? [{
              title: (parsed.title ?? '').trim() || trimmed.slice(0, 60),
              amount: parsed.amount,
              category: parsed.category,
              merchant: parsed.merchant ?? null,
            }]
          : [];

      if (itemsToSave.length > 0) {
        for (const item of itemsToSave) {
          await onAddExpense(item, { silent: true, batchCount: itemsToSave.length });
        }
        const totalAdded = itemsToSave.reduce((sum, item) => sum + item.amount, 0);
        const summaryText = itemsToSave
          .map((item) => `**${item.title}** (Rs ${item.amount.toLocaleString()} · ${item.category})`)
          .join(', ');
        return {
          answer: L(
            `Shamil kar diya gaya: ${summaryText} — Kul **Rs ${totalAdded.toLocaleString()}**. Yeh kharcha ab Home, Kharchay aur Graphs mein nazar aa raha hai.`,
            `Added ${summaryText} — Total **Rs ${totalAdded.toLocaleString()}**. Your Dashboard, Expenses, and Graphs are now updated.`,
            `شامل کر دیا گیا: ${summaryText} — کل **Rs ${totalAdded.toLocaleString()}**۔ یہ خرچہ اب ہوم، اخراجات اور گراف میں شامل ہے۔`,
          ),
          tools_used: ['add_expense'],
        };
      }
    }

    return null;
  };

  const executeQuery = async (
    promptText: string,
    history: Array<{ role: string; content: string }>,
    displayLabel?: string,
  ) => {
    if (agentLoading) return;
    setAgentLoading(true);
    setAgentError(null);

    const userMsgId = `user-${Date.now()}`;
    setChatMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: displayLabel ?? promptText },
    ]);

    try {
      const directResult = await tryExecuteDirectChatAction(promptText);
      if (directResult) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            role: 'assistant',
            content: directResult.answer,
            tools_used: directResult.tools_used,
          },
        ]);
        onRetryData();
        void loadAnomalies();
        setAgentLoading(false);
        return;
      }
    } catch (actionErr) {
      setAgentError(
        actionErr instanceof Error
          ? actionErr.message
          : L('Action mukammal nahi ho saka.', 'Could not complete that action.', 'یہ عمل مکمل نہیں ہو سکا۔'),
      );
      setAgentLoading(false);
      return;
    }

    const asksIndividualTx =
      /\b(top|kharchay|kharcha|transaction|transactions|list|sab se bara|zyada|kab|kahan|detail|details|recent|taza|item|items)\b|خرچ|تفصیل/i.test(
        promptText,
      );
    let txContext = '';
    if (asksIndividualTx && transactions.length > 0) {
      const topSorted = [...transactions]
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 6)
        .map((tx) => `${tx.title}: Rs ${tx.amount} (${tx.category}, ${tx.date}${tx.merchant ? `, ${tx.merchant}` : ''})`);
      txContext = `\n[Top/Recent Transactions: ${topSorted.join(' | ')}]`;
    }

    const langDirective =
      language === 'urdu'
        ? '\n[ہدایت: صرف اردو میں جواب دیں۔ اگر سوال دائرہ کار سے باہر ہو تو واضح بتائیں کہ آپ صرف اخراجات، بجٹ، ٹرینڈ، موازنہ، غیر معمولی اخراجات اور ٹرانزیکشن فلیگ کرنے میں مدد کر سکتے ہیں۔]'
        : language === 'roman_urdu'
        ? '\n[Strict: Sirf Roman Urdu mein jawab dein. Agar sawal aapke kaam se bahar ho to saaf batayein ke aap sirf kharchay, budget, trends, mawazna, anomalies aur flag karne mein madad kar sakte hain.]'
        : '\n[If out of scope, politely state you only help with KharchaAI expenses, budgets, trends, MoM comparisons, anomalies, and flagging transactions.]';
    const suffix = `${txContext}${langDirective}`.slice(0, 520);
    const promptWithLang = langDirective && !promptText.includes('ZARURI HIDAYAT') && !promptText.includes('اہم ہدایت')
      ? `${promptText.slice(0, 990 - suffix.length)}${suffix}`
      : promptText.slice(0, 1000);

    try {
      const request: AgentQueryRequest = {
        prompt: promptWithLang,
        conversation_history: history,
      };
      const response = await apiClient.post<AgentQueryResponse, AgentQueryRequest>('agent/query', request, {
        timeoutMs: 90_000,
      });
      if (response.status !== 'success') {
        setAgentError(
          response.answer ||
            L(
              'Financial auditor abhi jaiza mukammal nahi kar saka. Dobara koshish karein.',
              'The financial auditor could not complete this review. Try again.',
              'مالی آڈیٹر ابھی جائزہ مکمل نہیں کر سکا۔ دوبارہ کوشش کریں۔',
            ),
        );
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
      setAgentError(
        error instanceof ApiError
          ? error.message
          : L(
              'Financial auditor abhi dastiyab nahi. Dobara koshish karein.',
              'The financial auditor is unavailable. Try again.',
              'مالی آڈیٹر ابھی دستیاب نہیں۔ دوبارہ کوشش کریں۔',
            ),
      );
    } finally {
      setAgentLoading(false);
    }
  };

  const requestAnalysis = async () => {
    setChatMessages([]);
    const userDisplay = L(
      'Mere is mahine ke kharchay aur budget ka poora audit karein.',
      'Review my monthly spending, budgets, and anomalies.',
      'میرے اس ماہ کے اخراجات اور بجٹ کا مکمل آڈٹ کریں۔',
    );
    await executeQuery(PROMPTS[language], [], userDisplay);
  };

  const sendUserReply = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || agentLoading) return;
    setReplyInput('');
    const history = chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    await executeQuery(trimmed, history, trimmed);
  };

  const openActionGuide = () => {
    if (agentLoading) return;
    const nowTs = Date.now();
    setChatMessages((prev) => [
      ...prev,
      {
        id: `user-${nowTs}`,
        role: 'user',
        content: L(
          'Naya kharcha / budget update karo',
          'Add expense / update budget',
          'نیا خرچہ / بجٹ اپ ڈیٹ کریں',
        ),
      },
      {
        id: `asst-${nowTs + 1}`,
        role: 'assistant',
        content: L(
          'Main seedha database mein kharcha add/delete ya budget update kar sakta hoon. Apna command likhein — maslan:\n- **Kharcha add:** "500 ka petrol dalwaya add kardo"\n- **Budget update:** "Groceries ka budget 20000 kardo"\n- **Delete:** "Aakhri kharcha delete kardo"',
          'I can directly add/delete expenses or update budgets in your database. Type a command — for example:\n- **Add expense:** "Add 500 for petrol"\n- **Update budget:** "Set Groceries budget to 20000"\n- **Delete:** "Delete last expense"',
          'میں براہِ راست ڈیٹا بیس میں خرچہ شامل/حذف یا بجٹ اپ ڈیٹ کر سکتا ہوں۔ اپنا کمانڈ لکھیں — مثلاً:\n- **خرچہ شامل کریں:** "500 ka petrol add kardo"\n- **بجٹ اپ ڈیٹ:** "Groceries ka budget 20000 kardo"\n- **حذف کریں:** "Aakhri kharcha delete kardo"',
        ),
      },
    ]);
    setReplyInput(L('500 ka petrol add kardo', 'Add 500 for petrol', '500 ka petrol add kardo'));
  };

  // Real 7-day bars from expense dates (no placeholder values).
  const weeklyBarData: DayBarData[] = useMemo(() => {
    const dayNames =
      language === 'urdu'
        ? ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ']
        : language === 'roman_urdu'
        ? ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Juma', 'Hafta']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const urduMonths = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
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
        subLabel:
          language === 'urdu'
            ? `${date.getDate()} ${urduMonths[date.getMonth()]}`
            : `${date.getDate()} ${date.toLocaleString('en-GB', { month: 'short' })}`,
        expenseAmount: total,
        budgetAmount: dailyTarget,
        isToday: i === 0,
      });
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, budgetStatus, language]);

  const donutSegments: DonutSegment[] = useMemo(() => {
    if (!summary?.category_breakdown) return [];
    return Object.entries(summary.category_breakdown).map(([cat, detail]) => {
      const meta = getCategoryMeta(cat);
      return {
        label: pick(language, meta.roman, meta.label, meta.urdu),
        amount: detail.amount_pkr,
        percentage: summary.total_expense_pkr > 0 ? (detail.amount_pkr / summary.total_expense_pkr) * 100 : 0,
        color: meta.color,
      };
    });
  }, [summary, language]);

  const hasBudget = !!budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';
  const statusLabel = (() => {
    const s = budgetStatus?.overall_status;
    if (s === 'on_track') return L('Sab control mein', 'On track', 'بجٹ قابو میں ہے');
    if (s === 'exceeded') return L('Budget se bahar', 'Exceeded', 'بجٹ سے تجاوز');
    if (s === 'near_limit') return L('Hadd ke qareeb', 'Near limit', 'حد کے قریب');
    if (s === 'pacing_fast') return L('Raftaar tez hai', 'Pacing fast', 'رفتار تیز ہے');
    return s?.replaceAll('_', ' ') ?? '';
  })();
  const healthColor =
    budgetStatus?.overall_status === 'exceeded' ? colors.coral : budgetStatus?.overall_status === 'near_limit' || budgetStatus?.overall_status === 'pacing_fast' ? colors.saffron : colors.mint;

  const comparison =
    comparisonPeriod === 'week'
      ? {
          a: L('Is hafte', 'This week', 'اس ہفتے'),
          b: L('Pichle hafte', 'Last week', 'گزشتہ ہفتے'),
          aVal: currentWeekTotal,
          bVal: prevWeekTotal,
          aCount: currentWeekTx.length,
          bCount: prevWeekTx.length,
          diff: weekDiff,
          pct: weekPercentChange,
        }
      : {
          a: L('Is mahine', 'This month', 'اس ماہ'),
          b: L('Pichle mahine', 'Last month', 'گزشتہ ماہ'),
          aVal: currentMonthTotal,
          bVal: prevMonthTotal,
          aCount: currentMonthTx.length,
          bCount: prevMonthTx.length,
          diff: monthDiff,
          pct: monthPercentChange,
        };
  const compMax = Math.max(comparison.aVal, comparison.bVal, 1);

  return (
    <ScrollView
      style={{ flex: 1 }}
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
                <Text style={styles.liveText}>{L('AUDITOR AGENT LIVE', 'AUDITOR AGENT LIVE', 'آڈیٹر ایجنٹ فعال')}</Text>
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
                  <RobotIcon size={44} />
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
                  <Text style={[styles.heroCtaText, { color: gradients.hero[0] }]}>
                    {agentLoading
                      ? L('Jaiza ho raha hai…', 'Auditing records…', 'جائزہ جاری ہے…')
                      : L('Mera poora jaiza lo', 'Run full AI audit', 'میرا مکمل جائزہ لیں')}
                  </Text>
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
                      <RobotIcon size={20} />
                    </View>
                    <Text style={[styles.botName, { color: colors.text }]}>{L('Financial Auditor', 'Financial Auditor', 'مالیاتی آڈیٹر')}</Text>
                    <Tag label={L('TASDEEQ SHUDA', 'GROUNDED', 'مستند ریکارڈ')} color={colors.mint} icon="shield-checkmark" />
                  </View>
                  <FormattedAuditorContent content={msg.content} language={language} />
                  {msg.tools_used && msg.tools_used.length > 0 && (
                    <View style={styles.toolsRow}>
                      {[...new Set(msg.tools_used)].map((tool) => (
                        <Tag key={tool} label={TOOL_LABELS_BY_LANG[language][tool] ?? tool} color={colors.sky} icon="construct" />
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
                  <RobotIcon size={22} />
                </Breathe>
                <Text style={[styles.thinkingText, { color: colors.textSecondary }]}>
                  {L('Auditor tools chala raha hai', 'Auditor is analyzing records', 'آڈیٹر ریکارڈ کی جانچ کر رہا ہے')}
                </Text>
                <TypingDots color={colors.primary} />
              </View>
            </FadeIn>
          )}

          {/* Dynamic Context-Aware Quick Options — strictly matched to what the AI agent actually asked/suggested */}
          {(() => {
            const lastAssistantRaw = [...chatMessages].reverse().find((m) => m.role === 'assistant')?.content || '';
            const lastAssistantMsg = lastAssistantRaw.toLowerCase();
            // Focus on the closing question / CTA lines so earlier mentions (e.g. "koi naya budget suggest nahi") don't misfire
            const tailLines = lastAssistantRaw
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .slice(-3)
              .join(' ')
              .toLowerCase();

            let options: Array<{ label: string; text: string; icon: any; color: string }> = [];

            const asksToSaveBudget =
              (tailLines.includes('save kar') ||
                tailLines.includes('set kar') ||
                tailLines.includes('update kar') ||
                tailLines.includes('confirm') ||
                tailLines.includes('would you like me to set') ||
                tailLines.includes('محفوظ کر') ||
                tailLines.includes('سیٹ کر')) &&
              tailLines.includes('budget') &&
              !tailLines.includes('nahi kar raha');

            const asksTrendOrFlag =
              tailLines.includes('trend') ||
              tailLines.includes('flag') ||
              tailLines.includes('nazar') ||
              tailLines.includes('فلیگ') ||
              tailLines.includes('رجحان');

            const isOutOfScopeOrCapabilities =
              lastAssistantMsg.includes('sirf aapke') ||
              lastAssistantMsg.includes('sirf kharchay') ||
              lastAssistantMsg.includes('only help with') ||
              lastAssistantMsg.includes('cannot') ||
              lastAssistantMsg.includes('nahi kar sakta') ||
              lastAssistantMsg.includes('نہیں کر سکتا') ||
              lastAssistantMsg.includes('پوچھ سکتے ہیں');

            const isActionGuidePrompt =
              lastAssistantMsg.includes('seedha database mein') ||
              lastAssistantMsg.includes('directly add/delete') ||
              lastAssistantMsg.includes('براہِ راست ڈیٹا بیس');

            if (isActionGuidePrompt) {
              options = [
                {
                  label: L('500 ka petrol add kardo', 'Add 500 for petrol', '500 کا پیٹرول شامل کریں'),
                  text: L('500 ka petrol dalwaya add kardo', 'Add 500 for petrol', '500 ka petrol dalwaya add kardo'),
                  icon: 'add-circle',
                  color: colors.mint,
                },
                {
                  label: L('Groceries budget 20,000 kardo', 'Set Groceries budget 20,000', 'راشن بجٹ 20,000 کریں'),
                  text: L('Groceries ka budget 20000 kardo', 'Set Groceries budget to 20000', 'Groceries ka budget 20000 kardo'),
                  icon: 'options',
                  color: colors.primaryText,
                },
                {
                  label: L('Aakhri kharcha delete kardo', 'Delete last expense', 'آخری خرچہ حذف کریں'),
                  text: L('Aakhri kharcha delete kardo', 'Delete last expense', 'Aakhri kharcha delete kardo'),
                  icon: 'trash',
                  color: colors.coral,
                },
              ];
            } else if (isOutOfScopeOrCapabilities) {
              options = [
                {
                  label: L('Mahana audit karein', 'Run monthly audit', 'ماہانہ آڈٹ کریں'),
                  text: L('Mere is mahine ke kharchay aur budget ka jaiza lein.', 'Review my monthly expenses and budget.', 'میرے اس ماہ کے اخراجات اور بجٹ کا جائزہ لیں۔'),
                  icon: 'sparkles',
                  color: colors.primaryText,
                },
                {
                  label: L('Budget status dekhein', 'Check budget status', 'بجٹ کی صورتحال دیکھیں'),
                  text: L('Mera budget status batayein.', 'Check my budget status.', 'میرے بجٹ کی صورتحال بتائیں۔'),
                  icon: 'wallet',
                  color: colors.mint,
                },
                {
                  label: L('Category trend dekhein', 'Check category trend', 'زمرے کا رجحان دیکھیں'),
                  text: L('Sab se bari category ka trend dikhayein.', 'Show the trend for my top category.', 'سب سے بڑے زمرے کا رجحان دکھائیں۔'),
                  icon: 'trending-up',
                  color: colors.sky,
                },
              ];
            } else if (asksToSaveBudget) {
              options = [
                {
                  label: L('Haan, yeh budget set karein', 'Yes, update this budget', 'ہاں، یہ بجٹ سیٹ کریں'),
                  text: L('Haan, yeh budget update kar dein.', 'Yes, please update this budget.', 'ہاں، یہ بجٹ سیٹ کر دیں۔'),
                  icon: 'checkmark-circle',
                  color: colors.mint,
                },
                {
                  label: L('Nahi, purana theek hai', 'No, keep current', 'نہیں، پرانا ٹھیک ہے'),
                  text: L('Nahi, maujooda budget theek hai.', 'No, keep the current budget.', 'نہیں، موجودہ بجٹ ٹھیک ہے۔'),
                  icon: 'close-circle',
                  color: colors.coral,
                },
                {
                  label: L('Kharche kam kaise karein?', 'How to cut spending?', 'اخراجات کیسے کم کریں؟'),
                  text: L('Is category ke kharche kam karne ke mashware dein.', 'Suggest ways to cut spending in this category.', 'اس زمرے کے اخراجات کم کرنے کے مشورے دیں۔'),
                  icon: 'bulb',
                  color: colors.saffron,
                },
              ];
            } else if (asksTrendOrFlag) {
              options = [
                {
                  label: L('Category trend dikhayein', 'Show category trend', 'زمرے کا رجحان دکھائیں'),
                  text: L('Meri sab se zyada kharch hone wali category ka trend dikhayein.', 'Show the spending trend for my top category.', 'سب سے زیادہ خرچ ہونے والے زمرے کا رجحان دکھائیں۔'),
                  icon: 'trending-up',
                  color: colors.sky,
                },
                {
                  label: L('Bara kharcha flag karein', 'Flag largest expense', 'سب سے بڑا خرچہ فلیگ کریں'),
                  text: L('Is mahine ka sab se bara kharcha review ke liye flag kar dein.', 'Flag the largest expense this month for review.', 'اس ماہ کا سب سے بڑا خرچہ جائزے کے لیے فلیگ کر دیں۔'),
                  icon: 'flag',
                  color: colors.coral,
                },
                {
                  label: L('Bachat ka mashwara dein', 'Give savings tips', 'بچت کا مشورہ دیں'),
                  text: L('Is mahine bachat karne ke mashware dein.', 'Give me practical tips to save this month.', 'اس ماہ بچت کرنے کے عملی مشورے دیں۔'),
                  icon: 'bulb',
                  color: colors.mint,
                },
              ];
            } else if (tailLines.includes('bijli') || tailLines.includes('electricity') || tailLines.includes('bill') || tailLines.includes('بجلی') || tailLines.includes('بل')) {
              options = [
                {
                  label: L('Bijli kharcha kam karne ka hal', 'How to reduce bill', 'بجلی کا بل کیسے کم کریں'),
                  text: L('Bijli ka kharcha kam karne ke tareeqay batayein.', 'How can I reduce my electricity bill?', 'بجلی کا خرچہ کم کرنے کے طریقے بتائیں۔'),
                  icon: 'flash',
                  color: colors.saffron,
                },
                {
                  label: L('Pichle maheene se mawazna', 'Compare with last month', 'پچھلے ماہ سے موازنہ'),
                  text: L('Pichle maheene ke muqable mein kitna farq hai?', 'How does this compare to last month?', 'پچھلے ماہ کے مقابلے میں کتنا فرق ہے؟'),
                  icon: 'stats-chart',
                  color: colors.sky,
                },
                {
                  label: L('Koi anomaly hai?', 'Any anomaly detected?', 'کیا کوئی غیر معمولی خرچہ ہے؟'),
                  text: L('Kya is bill mein koi anomaly hai?', 'Are there any anomalies in this bill?', 'کیا اس بل میں کوئی غیر معمولی تبدیلی ہے؟'),
                  icon: 'alert-circle',
                  color: colors.coral,
                },
              ];
            } else if (tailLines.includes('rashan') || tailLines.includes('groceries') || tailLines.includes('راشن')) {
              options = [
                {
                  label: L('Rashan ki bachat tips', 'Grocery savings tips', 'راشن کی بچت کے طریقے'),
                  text: L('Rashan ke kharchay mein bachat kaise ho sakti hai?', 'How can I save on groceries?', 'راشن کے خرچے میں بچت کیسے ہو سکتی ہے؟'),
                  icon: 'basket',
                  color: colors.mint,
                },
                {
                  label: L('Rashan ka trend dekhein', 'Check grocery trend', 'راشن کا رجحان دیکھیں'),
                  text: L('Groceries category ka trend dikhayein.', 'Show the Groceries category trend.', 'راشن کے زمرے کا رجحان دکھائیں۔'),
                  icon: 'trending-up',
                  color: colors.primaryText,
                },
              ];
            } else {
              options = [
                {
                  label: L('Ajeeb kharchay jaancho & flag karo', 'Scan anomalies & flag', 'غیر معمولی اخراجات جانچیں اور فلیگ کریں'),
                  text: L(
                    'Mere kharchon mein ajeeb ya zyada kharchay jaancho aur agar koi mashkook transaction ho to uski ID aur tafseel bata kar poochein ke flag karna hai ya nahi.',
                    'Scan my transactions for spending anomalies or outliers, show any suspicious transaction ID and details, and ask if I want to flag it.',
                    'میرے اخراجات میں غیر معمولی یا زیادہ خرچے جانچیں اور اگر کوئی مشکوک ٹرانزیکشن ہو تو اس کی تفصیل بتا کر پوچھیں کہ فلیگ کرنا ہے یا نہیں۔',
                  ),
                  icon: 'flag',
                  color: colors.coral,
                },
                {
                  label: L('Mahine ke end ka budget forecast', 'Month-end budget forecast', 'ماہ کے آخر کا بجٹ اندازہ'),
                  text: L(
                    'Mera current budget status aur rozana kharch ki raftaar dekh kar mahine ke end ka budget forecast banayein aur batayein kaunsi category over-budget ho sakti hai.',
                    'Analyze my current budget status and spending pace to forecast month-end totals and warn which categories risk going over budget.',
                    'میرا موجودہ بجٹ اسٹیٹس اور روزانہ خرچ کی رفتار دیکھ کر ماہ کے آخر کا بجٹ اندازہ لگائیں اور بتائیں کون سا زمرہ بجٹ سے بڑھ سکتا ہے۔',
                  ),
                  icon: 'analytics',
                  color: colors.sky,
                },
                {
                  label: L('Naya kharcha / budget update karo', 'Add expense / update budget', 'نیا خرچہ / بجٹ اپ ڈیٹ کریں'),
                  text: '__AGENT_ACTION_GUIDE__',
                  icon: 'flash',
                  color: colors.mint,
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
                    onPress={() => {
                      if (opt.text === '__AGENT_ACTION_GUIDE__') {
                        openActionGuide();
                      } else {
                        void sendUserReply(opt.text);
                      }
                    }}
                  />
                ))}
              </ScrollView>
            );
          })()}

          <View style={[styles.replyBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              style={[styles.replyInput, { color: colors.text }]}
              placeholder={L('Apna jawab likhein ya sawal poochein…', 'Type your reply or question…', 'اپنا جواب یا سوال لکھیں…')}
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
            <Text style={[styles.resetText, { color: colors.textTertiary }]}>
              {L('Naya jaiza shuru karein', 'Start fresh audit', 'نیا جائزہ شروع کریں')}
            </Text>
          </PressableScale>
        </View>
      )}

      {!!agentError && (
        <FadeIn style={[styles.hPad, { marginTop: SPACING.md }]}>
          <ErrorBanner message={agentError} onRetry={() => void requestAnalysis()} />
        </FadeIn>
      )}

      {/* ── This week ───────────────────────────────────────────────────── */}
      <SectionHeader title={L('Is hafte ka kharcha', 'This week', 'اس ہفتے کا خرچہ')} subtitle={L('Pichle 7 din · tap karein tafseel ke liye', 'Last 7 days · tap a bar for details', 'گزشتہ ۷ دن · تفصیل کے لیے دبائیں')} />
      <FadeIn delay={100} style={styles.hPad}>
        <Card>
          <View style={styles.cardTopRow}>
            <View>
              <Text style={[styles.kicker, { color: colors.textTertiary }]}>{L('7 DIN KA TOTAL', '7-DAY TOTAL', '۷ دن کا کل خرچہ')}</Text>
              <Text style={[styles.bigValue, NUMERIC, { color: colors.text }]}>{money(currentWeekTotal)}</Text>
            </View>
            {weekPercentChange !== null && (
              <Tag
                label={`${Number(weekPercentChange) > 0 ? '▲' : '▼'} ${Math.abs(Number(weekPercentChange))}%`}
                color={Number(weekPercentChange) > 0 ? colors.coral : colors.mint}
              />
            )}
          </View>
          <BarChart data={weeklyBarData} maxHeight={150} language={language} />
        </Card>
      </FadeIn>

      {/* ── Monthly breakdown ───────────────────────────────────────────── */}
      <SectionHeader title={L('Mahana tafseel', 'Monthly breakdown', 'ماہانہ تفصیل')} subtitle={summary ? `${summary.total_transactions} ${L('kharchay', 'expenses', 'اخراجات')} · ${summary.month}/${summary.year}` : undefined} />
      <FadeIn delay={140} style={styles.hPad}>
        <Card>
          {dataLoading && !summary ? (
            <Skeleton height={150} color={colors.surfaceAlt} />
          ) : !summary ? (
            <ErrorBanner message={dataError ?? L('Mahana khulasa abhi dastiyab nahi.', 'Monthly spending summary is unavailable.', 'ماہانہ خلاصہ دستیاب نہیں۔')} onRetry={onRetryData} />
          ) : donutSegments.length === 0 ? (
            <EmptyState
              compact
              icon="pie-chart"
              title={L('Is mahine koi kharcha nahi', 'No expenses this month', 'اس ماہ کوئی خرچہ نہیں')}
              message={L('Kharchay add hotay hi yahan chart ban jaye ga.', 'Add expenses to see your chart here.', 'اخراجات شامل کرتے ہی چارٹ بن جائے گا۔')}
            />
          ) : (
            <>
              <DonutChart segments={donutSegments} totalAmount={summary.total_expense_pkr} size={140} strokeWidth={17} centerLabel={L('Is mahine', 'This month', 'اس ماہ')} language={language} />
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
                            <Text style={[styles.catName, { color: colors.text }]}>{L(meta.roman, meta.label, meta.urdu)}</Text>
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
                          <Text style={[styles.catCount, { color: colors.textTertiary }]}>
                            {data.transaction_count} {L('kharchay', 'expenses', 'اخراجات')}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
              </View>
              {summary.month_over_month_comparison && (
                <Text style={[styles.mutedText, { color: colors.textTertiary }]}>
                  {summary.month_over_month_comparison.previous_period.month}/{summary.month_over_month_comparison.previous_period.year}{' '}
                  {L('ke muqable mein:', 'vs previous month:', 'کے مقابلے میں:')}{' '}
                  {summary.month_over_month_comparison.percentage_change === null
                    ? L('Pehla mahina (baseline)', 'Initial baseline', 'ابتدائی ریکارڈ')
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
          <ErrorBanner message={dataError ?? L('Budget status abhi dastiyab nahi.', 'Budget status is unavailable.', 'بجٹ کی صورتحال دستیاب نہیں۔')} onRetry={onRetryData} />
        ) : !hasBudget ? (
          <Card tone="saffron">
            <View style={styles.healthHead}>
              <Text style={{ fontFamily: FONT.regular, fontSize: 26 }}>🎯</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.healthTitle, { color: colors.text }]}>
                  {budgetStatus.overall_status === 'zero_limit'
                    ? L('Budget limit zero hai', 'Budget limit is zero', 'بجٹ کی حد صفر ہے')
                    : L('Abhi budget set nahi', 'No budget set yet', 'ابھی کوئی بجٹ مقرر نہیں')}
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, marginTop: 2 }]}>
                  {budgetStatus.overall_status === 'zero_limit'
                    ? L('Zero limit ko sehatmand budget nahi mana jata.', 'A zero-limit budget is not treated as healthy.', 'صفر حد والے بجٹ کو درست شمار نہیں کیا جاتا۔')
                    : L('Budget ke baghair “on track” nahi kaha ja sakta. Auditor se suggested budget poochein!', 'Set a budget first, or ask the AI auditor for recommendations.', 'بجٹ کے بغیر صورتحال واضح نہیں ہو سکتی۔ آڈیٹر سے تجویز پوچھیں!')}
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
                <Text style={[styles.healthTitle, { color: colors.text }]}>{statusLabel}</Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  {money(budgetStatus.total_spent_pkr)} / {money(budgetStatus.total_budget_pkr)} · {money(budgetStatus.total_remaining_pkr)} {L('baqi', 'left', 'باقی')}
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
            {(() => {
              const realOverspent = budgetStatus.overspent_categories.filter((item) => item.limit_pkr > 0);
              const realPacing = budgetStatus.pacing_alerts.filter((item) => item.limit_pkr > 0);
              return (
                <>
                  {realOverspent.map((item, index) => {
                    const catMeta = getCategoryMeta(item.category);
                    return (
                      <View key={`over-${item.budget_id ?? index}`} style={[styles.alertRow, { backgroundColor: colors.coralSoft }]}>
                        <Ionicons name="flame" size={14} color={colors.coral} />
                        <Text style={[styles.alertText, { color: colors.coral }]}>
                          {L(catMeta.roman, catMeta.label, catMeta.urdu)} {L('budget se bahar', 'over budget', 'بجٹ سے تجاوز')} · {money(item.spent_pkr)} / {money(item.limit_pkr)}
                        </Text>
                      </View>
                    );
                  })}
                  {realPacing.map((item, index) => {
                    const catMeta = getCategoryMeta(item.category);
                    return (
                      <View key={`pace-${item.budget_id ?? index}`} style={[styles.alertRow, { backgroundColor: colors.saffronSoft }]}>
                        <Ionicons name="speedometer" size={14} color={colors.saffron} />
                        <Text style={[styles.alertText, { color: colors.saffron }]}>
                          {L(catMeta.roman, catMeta.label, catMeta.urdu)} {L('tez chal raha hai', 'pacing fast', 'تیز رفتاری سے خرچ')} · {item.utilization_percentage.toFixed(1)}%
                        </Text>
                      </View>
                    );
                  })}
                  {realOverspent.length === 0 && realPacing.length === 0 && (
                    <View style={[styles.alertRow, { backgroundColor: colors.mintSoft }]}>
                      <Ionicons name="checkmark-circle" size={14} color={colors.mint} />
                      <Text style={[styles.alertText, { color: colors.mint }]}>
                        {L('Koi overspending ya pacing alert nahi — shabash! ✨', 'No overspending or pacing alerts — great job! ✨', 'کوئی زائد خرچ یا الرٹ نہیں — شاباش! ✨')}
                      </Text>
                    </View>
                  )}
                </>
              );
            })()}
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
                  {period === 'week' ? L('Hafta', 'Week', 'ہفتہ') : L('Mahina', 'Month', 'مہینہ')}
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
              <Text style={[styles.catCount, { color: colors.textTertiary }]}>{row.count} {L('kharchay', 'expenses', 'اخراجات')}</Text>
            </View>
          ))}

          {comparison.bVal > 0 && comparison.bCount > 0 ? (
            <View style={[styles.diffBox, { backgroundColor: comparison.diff > 0 ? colors.coralSoft : colors.mintSoft }]}>
              <Text style={{ fontFamily: FONT.regular, fontSize: 18 }}>{comparison.diff > 0 ? '📈' : comparison.diff < 0 ? '📉' : '➖'}</Text>
              <Text style={[styles.diffText, { color: comparison.diff > 0 ? colors.coral : colors.mint }]}>
                {comparison.diff > 0
                  ? `${compactMoney(comparison.diff)} ${L('zyada kharch hua', 'more spent', 'زائد خرچ ہوا')}`
                  : comparison.diff < 0
                  ? `${compactMoney(Math.abs(comparison.diff))} ${L('ki bachat!', 'saved!', 'کی بچت!')}`
                  : L('Bilkul barabar', 'Exactly the same', 'بالکل برابر')}
                {comparison.pct !== null
                  ? ` (${Number(comparison.pct) > 0 ? '+' : ''}${comparison.pct}%)`
                  : ''}
              </Text>
            </View>
          ) : (
            <View style={[styles.diffBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="information-circle" size={18} color={colors.primaryText} />
              <Text style={[styles.diffText, { color: colors.primaryText }]}>
                {comparisonPeriod === 'week'
                  ? L('Pichle hafte koi kharcha nahi tha — aglay hafte se mawazna hoga.', 'No spending last week — comparison starts next week.', 'گزشتہ ہفتے کوئی خرچہ نہیں تھا — موازنہ اگلے ہفتے سے ہوگا۔')
                  : L('Pichle mahine koi kharcha nahi tha — aglay mahine se mawazna hoga.', 'No spending last month — comparison starts next month.', 'گزشتہ ماہ کوئی خرچہ نہیں تھا — موازنہ اگلے ماہ سے ہوگا۔')}
              </Text>
            </View>
          )}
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
              <EmptyState
                compact
                icon="search"
                gradient={gradients.sky}
                title={L('Abhi check karne ko kuch nahi', 'Nothing to check yet', 'ابھی جانچ کے لیے کچھ نہیں')}
                message={L('Kharchay record hon ge to yahan pattern nazar aayein ge.', 'Once expenses are logged, patterns appear here.', 'اخراجات درج ہونے پر یہاں تفصیل نظر آئے گی۔')}
              />
            ) : anomalyReport.anomalies.length === 0 ? (
              <View style={styles.healthHead}>
                <Text style={{ fontFamily: FONT.regular, fontSize: 26 }}>✅</Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, flex: 1 }]}>
                  {anomalyReport.total_evaluated}{' '}
                  {L('records check kiye — koi ajeeb kharcha nahi mila.', 'records checked — no unusual spending detected.', 'ریکارڈ چیک کیے گئے — کوئی غیر معمولی خرچہ نہیں ملا۔')}
                </Text>
              </View>
            ) : (
              anomalyReport.anomalies.map((item) => {
                const meta = getCategoryMeta(item.category);
                const sevLabel =
                  item.severity === 'critical'
                    ? L('SHADEED', 'CRITICAL', 'انتہائی')
                    : item.severity === 'high'
                    ? L('ZYADA', 'HIGH', 'زیادہ')
                    : L('DARMIYANA', 'MODERATE', 'درمیانہ');
                return (
                  <View key={item.expense_id} style={[styles.anomaly, { borderColor: colors.border }]}>
                    <IconBadge icon={meta.icon} gradient={meta.gradient} size={36} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.catTop}>
                        <Text style={[styles.catName, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
                        <Tag label={sevLabel} color={item.severity === 'high' || item.severity === 'critical' ? colors.coral : colors.saffron} />
                      </View>
                      <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                        {money(item.amount_pkr)} · {L(`median se ${item.percentage_above_median.toFixed(0)}% zyada`, `${item.percentage_above_median.toFixed(0)}% above median`, `اوسط سے ${item.percentage_above_median.toFixed(0)}٪ زیادہ`)}
                      </Text>
                      <Text style={[styles.catCount, { color: colors.textTertiary }]}>{item.explanation}</Text>
                    </View>
                  </View>
                );
              })
            )}
            {anomalyReport.insufficient_history_categories.length > 0 && (
              <View style={[styles.historyBox, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.catName, { color: colors.text }]}>{L('Thori aur history chahiye', 'More history needed', 'مزید ریکارڈ درکار ہے')}</Text>
                {anomalyReport.insufficient_history_categories.map((item) => {
                  const catMeta = getCategoryMeta(item.category);
                  return (
                    <View key={item.category} style={styles.historyRow}>
                      <Text style={[styles.catCount, { color: colors.textSecondary, flex: 1 }]}>{L(catMeta.roman, catMeta.label, catMeta.urdu)}</Text>
                      <AnimatedProgressBar progress={item.sample_count / Math.max(1, item.required_samples)} colors={gradients.sky} trackColor={colors.surface} height={6} style={{ width: 80 }} />
                      <Text style={[styles.catCount, NUMERIC, { color: colors.textTertiary, width: 34, textAlign: 'right' }]}>
                        {item.sample_count}/{item.required_samples}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
            <Text style={[styles.disclaimer, { color: colors.textTertiary }]}>
              {L(
                'Ye checks sirf aapke ghar ke records ko unki apni history se milate hain. Kisi cheez ka daam badalna national inflation ya dukandar ki zyadati ka saboot nahi.',
                'These checks only compare your household records against their own history. Price changes do not prove national inflation or shop overcharging.',
                'یہ جانچ صرف آپ کے گھر کے سابقہ ریکارڈ کے مطابق کی جاتی ہے۔ قیمتوں میں تبدیلی ملکی مہنگائی یا دکاندار کی زیادتی کا ثبوت نہیں۔',
              )}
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
