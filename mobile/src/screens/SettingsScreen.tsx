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
import { money } from '../utils/format';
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
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'dark', label: 'Raat', icon: 'moon' },
  { value: 'light', label: 'Din', icon: 'sunny' },
  { value: 'system', label: 'Auto', icon: 'phone-portrait' },
];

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
}) => {
  const { colors, gradients, preference, setPreference } = useTheme();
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
  const { shake, style: shakeStyle } = useShake();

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
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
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
              <Text style={styles.profileName} numberOfLines={1}>{userName || userEmail?.split('@')[0] || 'KharchaAI Account'}</Text>
              <Text style={styles.profileEmail} numberOfLines={1}>{userEmail || 'Signed in account'}</Text>
              <View style={styles.memberPill}>
                <Ionicons name="shield-checkmark" size={11} color="#FFFFFF" />
                <Text style={styles.memberText}>Verified · Ghar ka Hisab-daar</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      </FadeIn>

      {/* Financial Discipline & Badges (Leaderboard) */}
      <SectionHeader title="Mera Hisab Badges & Score" subtitle="Budget discipline aur monthly bachat ke sharf" />
      <FadeIn delay={60} style={styles.hPad}>
        <Card>
          <View style={[styles.badgeScoreRow, { backgroundColor: colors.surfaceAlt }]}>
            <LinearGradient colors={gradients.hero} style={styles.badgeScoreIcon}>
              <Ionicons name="trophy" size={24} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.badgeScoreTitle, { color: colors.text }]}>Hisab Discipline: {hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 90 ? 'Awwal Darja (Top 5%)' : 'Munazzam Kharch'}</Text>
              <Text style={[styles.badgeScoreSub, { color: colors.textSecondary }]}>
                {hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 85
                  ? 'Pichle mahine se bachat zyada — Badshah badge unlocked!'
                  : 'Budget hadd ke mutabiq kharch karein aur naye badges hasil karein.'}
              </Text>
            </View>
          </View>

          <View style={styles.badgesGrid}>
            {[
              {
                id: 'badshah',
                title: 'Budget ka Badshah',
                desc: 'Expenses under budget',
                icon: 'ribbon' as const,
                gradient: gradients.brand,
                unlocked: hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 100,
              },
              {
                id: 'bachat',
                title: 'Bachat Master',
                desc: '20%+ budget bacha liya',
                icon: 'star' as const,
                gradient: gradients.hero,
                unlocked: hasBudget && (budgetStatus?.overall_utilization_percentage || 0) <= 80,
              },
              {
                id: 'streak',
                title: 'Streak Ustaad',
                desc: 'Rozana hisab darj kiya',
                icon: 'flame' as const,
                gradient: gradients.saffron,
                unlocked: true,
              },
              {
                id: 'rashan',
                title: 'Rashan Planner',
                desc: 'Groceries budget control',
                icon: 'basket' as const,
                gradient: gradients.mint,
                unlocked: (detailFor('Groceries')?.utilization_percentage || 0) <= 100,
              },
              {
                id: 'bill',
                title: 'Bill Hunter',
                desc: 'Bijli & gas digital records',
                icon: 'receipt' as const,
                gradient: gradients.sky,
                unlocked: true,
              },
            ].map((badge) => (
              <View
                key={badge.id}
                style={[
                  styles.badgeItem,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: badge.unlocked ? colors.border : 'transparent',
                    opacity: badge.unlocked ? 1 : 0.45,
                  },
                ]}
              >
                <LinearGradient colors={badge.gradient} style={styles.badgeMiniIcon}>
                  <Ionicons name={badge.icon} size={15} color="#FFFFFF" />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.badgeItemTitle, { color: colors.text }]} numberOfLines={1}>
                    {badge.title}
                  </Text>
                  <Text style={[styles.badgeItemDesc, { color: colors.textTertiary }]} numberOfLines={1}>
                    {badge.desc}
                  </Text>
                </View>
                {badge.unlocked ? (
                  <View style={[styles.badgeEarnedPill, { backgroundColor: colors.mintSoft }]}>
                    <Ionicons name="checkmark-done" size={12} color={colors.mint} />
                  </View>
                ) : (
                  <Ionicons name="lock-closed" size={13} color={colors.textTertiary} />
                )}
              </View>
            ))}
          </View>
        </Card>
      </FadeIn>

      {/* Appearance */}
      <SectionHeader title="Andaaz (Appearance)" subtitle="Dark mode pehle — aankhon ko araam" />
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
      <SectionHeader title="Category budgets" subtitle="Har category ki mahana hadd" />
      <FadeIn delay={120} style={styles.hPad}>
        <Card>
          {!!error && <ErrorBanner message={error} onRetry={onRetry} style={{ marginBottom: SPACING.md }} />}

          <View style={[styles.totalRow, { backgroundColor: colors.surfaceAlt }]}>
            <IconBadge icon="wallet" gradient={gradients.brand} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Kul mahana budget</Text>
              {loading ? (
                <ActivityIndicator color={colors.primary} size="small" style={{ alignSelf: 'flex-start', marginTop: 4 }} />
              ) : budgetStatusError || !budgetStatus ? (
                <Text style={[styles.totalValue, { color: colors.textTertiary }]}>{budgetStatusError ? 'Unavailable' : 'No data'}</Text>
              ) : (
                <Text style={[styles.totalValue, NUMERIC, { color: colors.text }]}>{money(budgetStatus.total_budget_pkr)}</Text>
              )}
            </View>
            {hasBudget && (
              <Text style={[styles.totalPct, NUMERIC, { color: colors.primaryText }]}>{Math.round(budgetStatus!.overall_utilization_percentage)}%</Text>
            )}
          </View>
          {!!budgetStatusError && <ErrorBanner message={budgetStatusError} onRetry={onRetry} style={{ marginTop: SPACING.sm }} />}
          {!loading && budgetStatus?.overall_status === 'no_budget' && (
            <Text style={[styles.note, { color: colors.textSecondary }]}>🎯 Is mahine koi budget set nahi. Neeche se pehla budget banayein!</Text>
          )}
          {!loading && budgetStatus?.overall_status === 'zero_limit' && (
            <Text style={[styles.note, { color: colors.textSecondary }]}>A budget has a zero limit; it is not treated as healthy.</Text>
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
                      <Text style={[styles.budgetName, { color: colors.text }]} numberOfLines={1}>{meta.label}</Text>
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
                      {detail ? `${money(detail.spent_pkr)} kharch · ${Math.round(pct)}%` : 'Abhi tak koi kharcha nahi'}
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
                {editingBudget ? `✏️ ${getCategoryMeta(editingBudget.category).label} budget edit karein` : '➕ Naya budget'}
              </Text>
              {!editingBudget && (
                <View style={styles.chips}>
                  {availableCategories.map((category) => {
                    const meta = getCategoryMeta(category);
                    return (
                      <Chip
                        key={category}
                        label={meta.label}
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
                    <Text style={[styles.note, { color: colors.textSecondary }]}>Har category ka budget ban chuka hai ✨</Text>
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
                  placeholder="Mahana limit"
                  editable={!formLocked}
                  containerStyle={{ flex: 1, marginBottom: 0 }}
                />
                <GradientButton
                  label={editingBudget ? 'Save' : 'Add'}
                  icon={editingBudget ? 'checkmark' : 'add'}
                  onPress={() => void handleSaveBudget()}
                  loading={saving}
                  disabled={formLocked || (!editingBudget && !createCategory)}
                />
              </View>
              {editingBudget && (
                <PressableScale onPress={cancelEdit} disabled={saving} style={styles.cancelEdit}>
                  <Text style={[styles.cancelEditText, { color: colors.textSecondary }]}>Cancel edit</Text>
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
      <SectionHeader title="Preferences" />
      <FadeIn delay={160} style={styles.hPad}>
        <Card padded={false}>
          {[
            { title: 'Smart price alerts', desc: 'Bijli slab ya daam barhne par alert', icon: 'notifications' as const, gradient: gradients.saffron, value: autoAlerts, onChange: updateAutoAlerts },
            { title: 'Offline receipt cache', desc: 'Kharchay device par mehfooz rakhein', icon: 'cloud-offline' as const, gradient: gradients.sky, value: offlineMode, onChange: updateOfflineMode },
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
        <GradientButton label="Sign out" icon="log-out" variant="outline" onPress={onSignOut} textStyle={{ color: colors.coral }} />
      </FadeIn>

      <FadeIn delay={240} style={styles.about}>
        <Text style={[styles.aboutBrand, { color: colors.text }]}>
          Kharcha<Text style={{ color: colors.primaryText }}>AI</Text>
        </Text>
        <Text style={[styles.aboutTag, { color: colors.textSecondary }]}>Har Kharchay Ka Smart Hisaab ✨</Text>
        <Text style={[styles.aboutVersion, { color: colors.textTertiary }]}>v1.1.0 · DevFest Pakistan 2026 · Made with ❤️ in Pakistan</Text>
      </FadeIn>

      <Dialog
        visible={Boolean(budgetToDelete)}
        onClose={() => setBudgetToDelete(null)}
        icon={<IconBadge icon="trash" gradient={gradients.coral} size={56} />}
        title="Budget delete karein?"
        message={budgetToDelete ? `${getCategoryMeta(budgetToDelete.category).label} · ${money(budgetToDelete.monthly_limit)}` : undefined}
        actions={
          <>
            <GradientButton label="Rehne dein" variant="outline" onPress={() => setBudgetToDelete(null)} disabled={saving} style={{ flex: 1 }} />
            <GradientButton label="Delete" icon="trash" gradient={gradients.coral} onPress={() => void confirmDelete()} loading={saving} style={{ flex: 1 }} />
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
