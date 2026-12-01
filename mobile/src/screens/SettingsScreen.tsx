import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS, type ThemePreference } from '../theme/palette';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedProgressBar, FadeIn, Float, PressableScale, hapticError, hapticTap, useShake } from '../motion';
import { Card, Chip, Dialog, ErrorBanner, GradientButton, IconBadge, SectionHeader, TextField } from '../ui';
import { money, pick, type AppLanguage } from '../utils/format';
import type { Budget, BudgetStatus, ExpenseCategory as ApiExpenseCategory } from '../types/api';
import { FONT } from '../theme/fonts';

const BUDGET_CATEGORIES: ApiExpenseCategory[] = [
  'Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport',
  'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other',
];

interface SettingsScreenProps {
  budgets: Budget[];
  budgetStatus: BudgetStatus | null;
  budgetStatusError: string | null;
  loading: boolean;
  error: string | null;
  saving: boolean;
  onRetry: () => void;
  userName: string | null;
  userEmail: string | null;
  onSignOut: () => void;
  onSaveBudget: (category: ApiExpenseCategory, monthlyLimit: number, existingBudget?: Budget) => Promise<void>;
  onDeleteBudget: (budget: Budget) => Promise<void>;
  overallBudget?: number | null;
  onSaveOverallBudget?: (limit: number | null) => Promise<void>;
  language?: AppLanguage;
  lowerSpendThanLastMonth?: boolean;
  transactionCount?: number;
  newBadgeIds?: string[];
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  budgets,
  budgetStatus,
  budgetStatusError,
  loading,
  error,
  saving,
  onRetry,
  userName,
  userEmail,
  onSignOut,
  onSaveBudget,
  onDeleteBudget,
  overallBudget = null,
  onSaveOverallBudget,
  language = 'roman_urdu',
  lowerSpendThanLastMonth = false,
  transactionCount = 0,
  newBadgeIds = [],
}) => {
  const { colors, gradients, isDark, preference, setPreference } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
  const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { value: 'dark', label: L('Raat', 'Dark', 'رات'), icon: 'moon' },
    { value: 'light', label: L('Din', 'Light', 'دن'), icon: 'sunny' },
    { value: 'system', label: L('Auto', 'Auto', 'خودکار'), icon: 'phone-portrait' },
  ];
  const [autoAlerts, setAutoAlerts] = useState(true);
  const [offlineMode, setOfflineMode] = useState(true);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem('kharcha_pref_auto_alerts'),
      AsyncStorage.getItem('kharcha_pref_offline_mode'),
    ])
      .then(([alerts, offline]) => {
        if (alerts !== null) setAutoAlerts(alerts === 'true');
        if (offline !== null) setOfflineMode(offline === 'true');
      })
      .catch(() => undefined);
  }, []);

  const updateAutoAlerts = (next: boolean) => {
    setAutoAlerts(next);
    AsyncStorage.setItem('kharcha_pref_auto_alerts', String(next)).catch(() => undefined);
  };

  const updateOfflineMode = (next: boolean) => {
    setOfflineMode(next);
    AsyncStorage.setItem('kharcha_pref_offline_mode', String(next)).catch(() => undefined);
  };
  const [selectedCategory, setSelectedCategory] = useState<ApiExpenseCategory>('Groceries');
  const [monthlyLimitInput, setMonthlyLimitInput] = useState('');
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [budgetFormError, setBudgetFormError] = useState<string | null>(null);
  const [budgetToDelete, setBudgetToDelete] = useState<Budget | null>(null);
  const [overallInput, setOverallInput] = useState(overallBudget ? String(overallBudget) : '');
  const { shake, style: shakeStyle } = useShake();

  useEffect(() => {
    setOverallInput(overallBudget ? String(overallBudget) : '');
  }, [overallBudget]);

  const availableCategories = BUDGET_CATEGORIES.filter((category) => !budgets.some((budget) => budget.category === category));
  const createCategory = availableCategories.includes(selectedCategory) ? selectedCategory : availableCategories[0];
  const formLocked = saving || loading || Boolean(error);

  const handleSaveBudget = async () => {
    const monthlyLimit = Number(monthlyLimitInput.replace(/,/g, '').trim());
    const category = editingBudget ? (editingBudget.category as ApiExpenseCategory) : createCategory;
    if (!category || !Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      setBudgetFormError('Category chunein aur zero se zyada limit likhein.');
      hapticError();
      shake();
      return;
    }
    setBudgetFormError(null);
    try {
      await onSaveBudget(category, monthlyLimit, editingBudget ?? undefined);
      setEditingBudget(null);
      setMonthlyLimitInput('');
      setSelectedCategory(BUDGET_CATEGORIES.find((item) => !budgets.some((budget) => budget.category === item)) ?? 'Groceries');
    } catch (saveError) {
      setBudgetFormError(saveError instanceof Error ? saveError.message : 'Could not save this budget. Try again.');
      hapticError();
      shake();
    }
  };

  const beginEdit = (budget: Budget) => {
    setBudgetFormError(null);
    setEditingBudget(budget);
    setMonthlyLimitInput(String(budget.monthly_limit));
  };

  const cancelEdit = () => {
    setEditingBudget(null);
    setMonthlyLimitInput('');
    setBudgetFormError(null);
  };

  const confirmDelete = async () => {
    if (!budgetToDelete) return;
    setBudgetFormError(null);
    try {
      await onDeleteBudget(budgetToDelete);
      if (editingBudget?.budget_id === budgetToDelete.budget_id) cancelEdit();
      setBudgetToDelete(null);
    } catch (deleteError) {
      setBudgetFormError(deleteError instanceof Error ? deleteError.message : 'Could not delete this budget. Try again.');
      setBudgetToDelete(null);
    }
  };

  const initials =
    (userName || userEmail?.split('@')[0] || 'KA')
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'KA';

  const detailFor = (category: string) => budgetStatus?.category_details.find((detail) => detail.category === category);
  const hasBudget = !!budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';

  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {/* Profile */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.profileShell, shadow(gradients.hero[0], 16, 0.4)]}>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.profile}>
            <View style={styles.profileOrb} />
            <Float distance={4}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            </Float>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.profileName} numberOfLines={1}>{userName || userEmail?.split('@')[0] || L('KharchaAI Account', 'KharchaAI Account', 'خرچہ اے آئی اکاؤنٹ')}</Text>
              <Text style={styles.profileEmail} numberOfLines={1}>{userEmail || L('Signed in account', 'Signed in account', 'لاگ اِن اکاؤنٹ')}</Text>
              <View style={styles.memberPill}>
                <Ionicons name="shield-checkmark" size={11} color="#FFFFFF" />
                <Text style={styles.memberText}>{L('Verified · Ghar ka Hisab-daar', 'Verified · Household Manager', 'تصدیق شدہ · گھر کا حساب دار')}</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      </FadeIn>

      {/* Financial Discipline & Badges (Leaderboard) */}
      <SectionHeader
        title={L('Mera Hisab Badges', 'My Achievement Badges', 'میرے کامیابی کے بیجز')}
        subtitle={L('Budget discipline aur monthly bachat ke sharf', 'Rewards for monthly savings & budget control', 'بجٹ نظم و ضبط اور ماہانہ بچت کے اعزازات')}
      />
      <FadeIn delay={60} style={styles.hPad}>
        <Card>
          <View style={[styles.badgeScoreRow, { backgroundColor: isDark ? '#241E0E' : '#FFFBEB', borderWidth: 1, borderColor: isDark ? 'rgba(245,158,11,0.35)' : '#FDE68A' }]}>
            <LinearGradient colors={['#FBBF24', '#D97706']} style={styles.badgeScoreIcon}>
              <Ionicons name="trophy" size={24} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.badgeScoreTitle, { color: colors.text }]}>
                {L('Hisab Darja:', 'Discipline Rank:', 'حساب کا درجہ:')}{' '}
                {hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 90
                  ? L('Awwal Darja (Top 5%)', 'First Class (Top 5%)', 'اول درجہ (ٹاپ ۵٪)')
                  : L('Munazzam Kharch', 'Steady Tracker', 'منظم خرچ')}
              </Text>
              <Text style={[styles.badgeScoreSub, { color: colors.textSecondary }]}>
                {hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 85
                  ? L('Shabash! Budget control mein — Badshah badge unlocked!', 'Great job staying under budget — Badshah badge unlocked!', 'شاباش! بجٹ قابو میں ہے — بادشاہ بیج حاصل ہو گیا!')
                  : L('Budget hadd ke mutabiq kharch karein aur badges hasil karein.', 'Stay within your budget limits to unlock exclusive badges.', 'بجٹ کے اندر خرچ کریں اور خاص بیجز حاصل کریں۔')}
              </Text>
            </View>
          </View>

          <View style={styles.badgesGrid}>
            {[
              {
                id: 'shuru',
                title: L('Hisab Shuru (Easy)', 'First Step (Easy)', 'پہلا قدم (آسان)'),
                desc: L('3+ kharchay aur 1 budget set karein', 'Log 3+ expenses & set 1 budget', '۳+ اخراجات اور ۱ بجٹ مقرر کریں'),
                icon: 'sparkles' as const,
                gradient: ['#06B6D4', '#0284C7'] as [string, string],
                cardBg: isDark ? '#0B222A' : '#ECFEFF',
                cardBorder: isDark ? 'rgba(6,182,212,0.35)' : '#A5F3FC',
                pillBg: isDark ? 'rgba(6,182,212,0.2)' : '#CFFAFE',
                accent: isDark ? '#22D3EE' : '#0369A1',
                unlocked: hasBudget && transactionCount >= 3,
              },
              {
                id: 'bachat',
                title: L('Bachat Master (Medium)', 'Savings Master (Medium)', 'بچت ماسٹر (درمیانہ)'),
                desc: L('10+ kharchay aur 35%+ budget bachayein', '10+ expenses & save 35%+ of budget', '۱۰+ اخراجات اور ۳۵٪+ بجٹ بچائیں'),
                icon: 'star' as const,
                gradient: ['#10B981', '#047857'] as [string, string],
                cardBg: isDark ? '#0D261E' : '#ECFDF5',
                cardBorder: isDark ? 'rgba(16,185,129,0.35)' : '#A7F3D0',
                pillBg: isDark ? 'rgba(16,185,129,0.2)' : '#D1FAE5',
                accent: isDark ? '#34D399' : '#047857',
                unlocked: hasBudget && transactionCount >= 10 && (budgetStatus?.overall_utilization_percentage || 0) <= 65,
              },
              {
                id: 'badshah',
                title: L('Budget ka Badshah (Hard)', 'Budget King (Hard)', 'بجٹ کا بادشاہ (مشکل)'),
                desc: L('15+ kharchay, budget control aur pichle mahine se bachat', '15+ expenses, under budget & beat last month', '۱۵+ اخراجات، بجٹ قابو اور پچھلے ماہ سے بچت'),
                icon: 'ribbon' as const,
                gradient: ['#FBBF24', '#D97706'] as [string, string],
                cardBg: isDark ? '#241C0C' : '#FFFBEB',
                cardBorder: isDark ? 'rgba(251,191,36,0.35)' : '#FDE68A',
                pillBg: isDark ? 'rgba(251,191,36,0.2)' : '#FEF3C7',
                accent: isDark ? '#FCD34D' : '#B45309',
                unlocked: hasBudget && transactionCount >= 15 && (budgetStatus?.overall_utilization_percentage || 0) <= 90 && lowerSpendThanLastMonth,
              },
            ].map((badge) => (
              <View
                key={badge.id}
                style={[
                  styles.badgeItem,
                  {
                    backgroundColor: badge.unlocked ? badge.cardBg : colors.surfaceAlt,
                    borderColor: badge.unlocked ? badge.cardBorder : colors.border,
                    opacity: badge.unlocked ? 1 : 0.42,
                  },
                ]}
              >
                <LinearGradient
                  colors={badge.unlocked ? badge.gradient : [colors.surfaceRaised, colors.borderStrong]}
                  style={styles.badgeMiniIcon}
                >
                  <Ionicons
                    name={badge.unlocked ? badge.icon : 'lock-closed'}
                    size={16}
                    color={badge.unlocked ? '#FFFFFF' : colors.textTertiary}
                  />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.badgeItemTitle, { color: badge.unlocked ? badge.accent : colors.textTertiary }]} numberOfLines={1}>
                    {badge.title}
                  </Text>
                  <Text style={[styles.badgeItemDesc, { color: badge.unlocked ? colors.textSecondary : colors.textTertiary }]} numberOfLines={1}>
                    {badge.desc}
                  </Text>
                </View>
                {badge.unlocked && newBadgeIds.includes(badge.id) && (
                  <View style={[styles.badgeEarnedPill, { backgroundColor: badge.accent }]}>
                    <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontFamily: FONT.black }}>
                      {L('NAYA', 'NEW', 'نیا')}
                    </Text>
                  </View>
                )}
                {badge.unlocked ? (
                  <View style={[styles.badgeEarnedPill, { backgroundColor: badge.pillBg }]}>
                    <Ionicons name="checkmark-done" size={13} color={badge.accent} />
                  </View>
                ) : (
                  <View style={[styles.badgeEarnedPill, { backgroundColor: colors.surfaceRaised, flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
                    <Ionicons name="lock-closed" size={11} color={colors.textTertiary} />
                    <Text style={{ color: colors.textTertiary, fontSize: 9.5, fontFamily: FONT.bold }}>
                      {L('BAND', 'LOCKED', 'مقفل')}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </Card>
      </FadeIn>

      {/* Appearance */}
      <SectionHeader title={L('Andaaz (Appearance)', 'Appearance', 'انداز (تھیم)')} subtitle={L('Din ya raat — apni pasand ka mode chunein', 'Pick light or dark appearance', 'دن یا رات کا موڈ منتخب کریں')} />
      <FadeIn delay={80} style={[styles.hPad, styles.themeRow]}>
        {THEME_OPTIONS.map((option) => {
          const selected = preference === option.value;
          const preview = option.value === 'light' ? LIGHT_COLORS : DARK_COLORS;
          return (
            <PressableScale
              key={option.value}
              onPress={() => {
                hapticTap();
                setPreference(option.value);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.themeCard, { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border }]}
            >
              <View style={[styles.themePreview, { backgroundColor: option.value === 'system' ? undefined : preview.background, borderColor: colors.border }]}>
                {option.value === 'system' ? (
                  <View style={styles.splitPreview}>
                    <View style={{ flex: 1, backgroundColor: DARK_COLORS.background }} />
                    <View style={{ flex: 1, backgroundColor: LIGHT_COLORS.background }} />
                  </View>
                ) : null}
                <View style={[styles.previewBar, { backgroundColor: gradients.brand[0] }]} />
                <View style={[styles.previewLine, { backgroundColor: option.value === 'light' ? '#D9D6EE' : '#2A2F52' }]} />
                <View style={[styles.previewLine, { width: '50%', backgroundColor: option.value === 'light' ? '#D9D6EE' : '#2A2F52' }]} />
              </View>
              <View style={styles.themeLabelRow}>
                <Ionicons name={option.icon} size={14} color={selected ? colors.primaryText : colors.textSecondary} />
                <Text style={[styles.themeLabel, { color: selected ? colors.text : colors.textSecondary }]}>{option.label}</Text>
              </View>
              {selected && (
                <View style={[styles.themeCheck, { backgroundColor: colors.primary }]}>
                  <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                </View>
              )}
            </PressableScale>
          );
        })}
      </FadeIn>

      {/* Budgets */}
      <SectionHeader title={L('Mahana Budget', 'Monthly Budgets', 'ماہانہ بجٹ')} subtitle={L('Overall budget ya har category ki alag hadd', 'Set an overall limit or per-category budgets', 'مجموعی بجٹ یا زمرہ وار حد مقرر کریں')} />
      <FadeIn delay={120} style={styles.hPad}>
        <Card>
          {!!error && <ErrorBanner message={error} onRetry={onRetry} style={{ marginBottom: SPACING.md }} />}

          <View style={[styles.totalRow, { backgroundColor: colors.surfaceAlt }]}>
            <IconBadge icon="wallet" gradient={gradients.brand} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{L('Kul mahana budget', 'Total monthly budget', 'کل ماہانہ بجٹ')}</Text>
              {loading ? (
                <ActivityIndicator color={colors.primary} size="small" style={{ alignSelf: 'flex-start', marginTop: 4 }} />
              ) : budgetStatusError || !budgetStatus ? (
                <Text style={[styles.totalValue, { color: colors.textTertiary }]}>
                  {budgetStatusError ? L('Dastiyab nahi', 'Unavailable', 'دستیاب نہیں') : L('Data nahi', 'No data', 'ڈیٹا نہیں')}
                </Text>
              ) : (
                <Text style={[styles.totalValue, NUMERIC, { color: colors.text }]}>{money(budgetStatus.total_budget_pkr)}</Text>
              )}
            </View>
            {hasBudget && (
              <Text style={[styles.totalPct, NUMERIC, { color: colors.primaryText }]}>{Math.round(budgetStatus!.overall_utilization_percentage)}%</Text>
            )}
          </View>

          {onSaveOverallBudget && budgets.length === 0 && (
            <View style={[styles.form, { backgroundColor: colors.surfaceAlt, borderColor: overallBudget ? colors.primary : colors.border, marginTop: SPACING.md }]}>
              <Text style={[styles.formTitle, { color: colors.text }]}>
                🎯 {L('Overall Budget (bina categories ke)', 'Overall Budget (no categories needed)', 'مجموعی بجٹ (بغیر زمروں کے)')}
              </Text>
              <View style={styles.formRow}>
                <TextField
                  prefix="Rs"
                  accessibilityLabel="Overall monthly budget in rupees"
                  value={overallInput}
                  onChangeText={setOverallInput}
                  keyboardType="decimal-pad"
                  placeholder={L('Maslan: 50000', 'e.g. 50000', 'مثلاً: ۵۰۰۰۰')}
                  containerStyle={{ flex: 1, marginBottom: 0 }}
                />
                <GradientButton
                  label={overallBudget ? L('Save', 'Save', 'محفوظ') : L('Set karein', 'Set', 'مقرر کریں')}
                  icon="checkmark"
                  onPress={() => {
                    const val = Number(overallInput.replace(/,/g, '').trim());
                    if (!Number.isFinite(val) || val <= 0) {
                      hapticError();
                      shake();
                      return;
                    }
                    void onSaveOverallBudget(val);
                  }}
                />
                {overallBudget ? (
                  <PressableScale
                    onPress={() => void onSaveOverallBudget(null)}
                    accessibilityLabel="Clear overall budget"
                    style={[styles.smallBtn, { backgroundColor: colors.coralSoft, width: 38, height: 38 }]}
                  >
                    <Ionicons name="trash" size={15} color={colors.coral} />
                  </PressableScale>
                ) : null}
              </View>
            </View>
          )}
          {!!budgetStatusError && <ErrorBanner message={budgetStatusError} onRetry={onRetry} style={{ marginTop: SPACING.sm }} />}
          {!loading && !hasBudget && budgetStatus?.overall_status === 'no_budget' && (
            <Text style={[styles.note, { color: colors.textSecondary }]}>🎯 {L('Is mahine koi budget set nahi. Neeche se pehla budget banayein!', 'No budget set this month. Add your first budget below!', 'اس ماہ کوئی بجٹ مقرر نہیں۔ نیچے سے پہلا بجٹ بنائیں!')}</Text>
          )}
          {!loading && budgetStatus?.overall_status === 'zero_limit' && (
            <Text style={[styles.note, { color: colors.textSecondary }]}>{L('Budget ki hadd zero hai — sahih limit darj karein.', 'A budget has a zero limit; it is not treated as healthy.', 'بجٹ کی حد صفر ہے — درست حد درج کریں۔')}</Text>
          )}

          {budgets.map((budget, index) => {
            const meta = getCategoryMeta(budget.category);
            const detail = detailFor(budget.category);
            const pct = detail ? detail.utilization_percentage : 0;
            return (
              <FadeIn key={budget.budget_id} delay={index * 50}>
                <View style={[styles.budgetRow, { borderColor: colors.border }]}>
                  <IconBadge icon={meta.icon} gradient={meta.gradient} size={38} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.budgetTop}>
                      <Text style={[styles.budgetName, { color: colors.text }]} numberOfLines={1}>{L(meta.roman, meta.label, meta.urdu)}</Text>
                      <Text style={[styles.budgetLimit, NUMERIC, { color: colors.text }]}>{money(budget.monthly_limit)}</Text>
                    </View>
                    <AnimatedProgressBar
                      progress={pct / 100}
                      colors={pct > 100 ? gradients.coral : pct > 80 ? gradients.saffron : meta.gradient}
                      trackColor={colors.surfaceAlt}
                      height={6}
                      delay={150 + index * 60}
                      style={{ marginTop: 6 }}
                    />
                    <Text style={[styles.budgetSpent, { color: colors.textTertiary }]}>
                      {detail ? `${money(detail.spent_pkr)} ${L('kharch', 'spent', 'خرچ')} · ${Math.round(pct)}%` : L('Abhi tak koi kharcha nahi', 'No spending yet', 'ابھی تک کوئی خرچہ نہیں')}
                    </Text>
                  </View>
                  <View style={styles.budgetActions}>
                    <PressableScale disabled={formLocked} onPress={() => beginEdit(budget)} accessibilityRole="button" accessibilityLabel={`Edit ${budget.category} budget`} style={[styles.smallBtn, { backgroundColor: colors.primarySoft }]}>
                      <Ionicons name="pencil" size={13} color={colors.primaryText} />
                    </PressableScale>
                    <PressableScale disabled={formLocked} onPress={() => setBudgetToDelete(budget)} accessibilityRole="button" accessibilityLabel={`Delete ${budget.category} budget`} style={[styles.smallBtn, { backgroundColor: colors.coralSoft }]}>
                      <Ionicons name="trash" size={13} color={colors.coral} />
                    </PressableScale>
                  </View>
                </View>
              </FadeIn>
            );
          })}
          {loading && budgets.length === 0 ? <ActivityIndicator color={colors.primary} style={{ marginTop: SPACING.md }} /> : null}

          {/* Form */}
          <Animated.View style={shakeStyle}>
            <View style={[styles.form, { backgroundColor: colors.surfaceAlt, borderColor: editingBudget ? colors.primary : colors.border }]}>
              <Text style={[styles.formTitle, { color: colors.text }]}>
                {editingBudget
                  ? `✏️ ${L(getCategoryMeta(editingBudget.category).roman, getCategoryMeta(editingBudget.category).label, getCategoryMeta(editingBudget.category).urdu)} ${L('budget edit karein', 'Edit budget', 'بجٹ میں ترمیم کریں')}`
                  : `➕ ${L('Naya budget', 'New budget', 'نیا بجٹ')}`}
              </Text>
              {!editingBudget && (
                <View style={styles.chips}>
                  {availableCategories.map((category) => {
                    const meta = getCategoryMeta(category);
                    return (
                      <Chip
                        key={category}
                        label={L(meta.roman, meta.label, meta.urdu)}
                        icon={meta.icon}
                        color={meta.color}
                        disabled={formLocked}
                        selected={createCategory === category}
                        onPress={() => {
                          setSelectedCategory(category);
                          setBudgetFormError(null);
                        }}
                      />
                    );
                  })}
                  {availableCategories.length === 0 && (
                    <Text style={[styles.note, { color: colors.textSecondary }]}>{L('Har category ka budget ban chuka hai ✨', 'Every category has a budget ✨', 'ہر زمرے کا بجٹ بن چکا ہے ✨')}</Text>
                  )}
                </View>
              )}
              <View style={styles.formRow}>
                <TextField
                  prefix="Rs"
                  accessibilityLabel="Monthly category budget in rupees"
                  value={monthlyLimitInput}
                  onChangeText={(value) => {
                    setMonthlyLimitInput(value);
                    setBudgetFormError(null);
                  }}
                  keyboardType="decimal-pad"
                  placeholder={L('Mahana limit', 'Monthly limit', 'ماہانہ حد')}
                  editable={!formLocked}
                  containerStyle={{ flex: 1, marginBottom: 0 }}
                />
                <GradientButton
                  label={editingBudget ? L('Save karein', 'Save', 'محفوظ کریں') : L('Add karein', 'Add', 'شامل کریں')}
                  icon={editingBudget ? 'checkmark' : 'add'}
                  onPress={() => void handleSaveBudget()}
                  loading={saving}
                  disabled={formLocked || (!editingBudget && !createCategory)}
                />
              </View>
              {editingBudget && (
                <PressableScale onPress={cancelEdit} disabled={saving} style={styles.cancelEdit}>
                  <Text style={[styles.cancelEditText, { color: colors.textSecondary }]}>{L('Edit mansookh karein', 'Cancel edit', 'ترمیم منسوخ کریں')}</Text>
                </PressableScale>
              )}
              {!!budgetFormError && (
                <Text accessibilityRole="alert" style={[styles.formError, { color: colors.coral }]}>
                  {budgetFormError}
                </Text>
              )}
            </View>
          </Animated.View>
        </Card>
      </FadeIn>

      {/* Preferences */}
      <SectionHeader title={L('Tarteebaat', 'Preferences', 'ترتیبات')} />
      <FadeIn delay={160} style={styles.hPad}>
        <Card padded={false}>
          {[
            {
              title: L('Smart qeemat alerts', 'Smart price alerts', 'اسمارٹ قیمت الرٹس'),
              desc: L('Bijli slab ya daam barhne par alert', 'Alert on utility slab or price spikes', 'بجلی سلیب یا قیمت بڑھنے پر اطلاع'),
              icon: 'notifications' as const,
              gradient: gradients.saffron,
              value: autoAlerts,
              onChange: updateAutoAlerts,
            },
            {
              title: L('Offline raseed cache', 'Offline receipt cache', 'آف لائن رسید محفوظ کریں'),
              desc: L('Kharchay device par mehfooz rakhein', 'Keep expenses cached on device', 'اخراجات ڈیوائس پر محفوظ رکھیں'),
              icon: 'cloud-offline' as const,
              gradient: gradients.sky,
              value: offlineMode,
              onChange: updateOfflineMode,
            },
          ].map((pref, index) => (
            <View key={pref.title} style={[styles.prefRow, index > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <IconBadge icon={pref.icon} gradient={pref.gradient} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: colors.text }]}>{pref.title}</Text>
                <Text style={[styles.prefDesc, { color: colors.textTertiary }]}>{pref.desc}</Text>
              </View>
              <Switch
                value={pref.value}
                onValueChange={(value) => {
                  hapticTap();
                  pref.onChange(value);
                }}
                trackColor={{ false: colors.surfaceRaised, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          ))}
        </Card>
      </FadeIn>

      <FadeIn delay={200} style={[styles.hPad, { marginTop: SPACING.xl }]}>
        <GradientButton label={L('Sign out karein', 'Sign out', 'لاگ آؤٹ')} icon="log-out" variant="outline" onPress={onSignOut} textStyle={{ color: colors.coral }} />
      </FadeIn>

      <FadeIn delay={240} style={styles.about}>
        <Text style={[styles.aboutBrand, { color: colors.text }]}>
          Kharcha<Text style={{ color: colors.primaryText }}>AI</Text>
        </Text>
        <Text style={[styles.aboutTag, { color: colors.textSecondary }]}>{L('Har Kharchay Ka Smart Hisaab ✨', 'Smart Household Auditor ✨', 'ہر خرچے کا اسمارٹ حساب ✨')}</Text>
        <Text style={[styles.aboutVersion, { color: colors.textTertiary }]}>v1.1.0 · DevFest Pakistan 2026</Text>
      </FadeIn>

      <Dialog
        visible={Boolean(budgetToDelete)}
        onClose={() => setBudgetToDelete(null)}
        icon={<IconBadge icon="trash" gradient={gradients.coral} size={56} />}
        title={L('Budget delete karein?', 'Delete budget?', 'بجٹ حذف کریں؟')}
        message={budgetToDelete ? `${L(getCategoryMeta(budgetToDelete.category).roman, getCategoryMeta(budgetToDelete.category).label, getCategoryMeta(budgetToDelete.category).urdu)} · ${money(budgetToDelete.monthly_limit)}` : undefined}
        actions={
          <>
            <GradientButton label={L('Rehne dein', 'Keep', 'رہنے دیں')} variant="outline" onPress={() => setBudgetToDelete(null)} disabled={saving} style={{ flex: 1 }} />
            <GradientButton label={L('Delete karein', 'Delete', 'حذف کریں')} icon="trash" gradient={gradients.coral} onPress={() => void confirmDelete()} loading={saving} style={{ flex: 1 }} />
          </>
        }
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: { marginHorizontal: SPACING.lg },
  profileShell: { borderRadius: RADIUS.xxl },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.base,
    padding: SPACING.lg,
    borderRadius: RADIUS.xxl,
    overflow: 'hidden',
  },
  profileOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -60,
    top: -90,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontFamily: FONT.black },
  profileName: { color: '#FFFFFF', fontSize: 20, fontFamily: FONT.black, letterSpacing: -0.4 },
  profileEmail: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, marginTop: 2, fontFamily: FONT.semibold },
  memberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(10,8,30,0.28)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginTop: SPACING.sm,
  },
  memberText: { color: '#FFFFFF', fontSize: 10.5, fontFamily: FONT.heavy },
  themeRow: { flexDirection: 'row', gap: SPACING.sm },
  themeCard: {
    flex: 1,
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    padding: SPACING.sm,
  },
  themePreview: {
    height: 64,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: 8,
    gap: 5,
    overflow: 'hidden',
  },
  splitPreview: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  previewBar: { height: 14, borderRadius: 5 },
  previewLine: { height: 6, borderRadius: 3, width: '80%' },
  themeLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 8 },
  themeLabel: { fontSize: 12.5, fontFamily: FONT.heavy },
  themeCheck: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  totalLabel: { fontSize: 12, fontFamily: FONT.bold },
  totalValue: { fontSize: 20, fontFamily: FONT.black, marginTop: 1 },
  totalPct: { fontSize: 18, fontFamily: FONT.black },
  note: { fontSize: 12.5, lineHeight: 18, marginTop: SPACING.md, fontFamily: FONT.semibold },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  budgetTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  budgetName: { fontSize: 13.5, fontFamily: FONT.heavy, flexShrink: 1 },
  budgetLimit: { fontSize: 13.5, fontFamily: FONT.black },
  budgetSpent: { fontSize: 11, fontFamily: FONT.semibold, marginTop: 4 },
  budgetActions: { gap: 6 },
  smallBtn: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  form: {
    marginTop: SPACING.base,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    padding: SPACING.md,
  },
  formTitle: { fontSize: 14, fontFamily: FONT.heavy, marginBottom: SPACING.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.md },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  cancelEdit: { alignSelf: 'center', paddingTop: SPACING.md },
  cancelEditText: { fontSize: 12.5, fontFamily: FONT.bold },
  formError: { marginTop: SPACING.sm, fontSize: 12.5, fontFamily: FONT.semibold },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.base,
  },
  prefTitle: { fontSize: 14, fontFamily: FONT.heavy },
  prefDesc: { fontSize: 11.5, marginTop: 2, fontFamily: FONT.medium },
  about: { alignItems: 'center', marginTop: SPACING.xxl, gap: 4 },
  aboutBrand: { fontSize: 22, fontFamily: FONT.black, letterSpacing: -0.6 },
  aboutTag: { fontSize: 12.5, fontFamily: FONT.bold },
  aboutVersion: { fontSize: 11, fontFamily: FONT.medium },
  badgeScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.md,
  },
  badgeScoreIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeScoreTitle: {
    fontSize: 13.5,
    fontFamily: FONT.heavy,
  },
  badgeScoreSub: {
    fontSize: 11.5,
    fontFamily: FONT.medium,
    lineHeight: 16,
    marginTop: 2,
  },
  badgesGrid: {
    gap: 8,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  badgeMiniIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeItemTitle: {
    fontSize: 12.5,
    fontFamily: FONT.bold,
  },
  badgeItemDesc: {
    fontSize: 10.5,
    fontFamily: FONT.medium,
  },
  badgeEarnedPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
});
