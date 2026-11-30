import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';
import type { Budget, BudgetStatus, ExpenseCategory as ApiExpenseCategory } from '../types/api';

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
  const [autoAlerts, setAutoAlerts] = useState(true);
  const [offlineMode, setOfflineMode] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<ApiExpenseCategory>('Groceries');
  const [monthlyLimitInput, setMonthlyLimitInput] = useState('');
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [budgetFormError, setBudgetFormError] = useState<string | null>(null);
  const [budgetToDelete, setBudgetToDelete] = useState<Budget | null>(null);

  const availableCategories = BUDGET_CATEGORIES.filter(
    (category) => !budgets.some((budget) => budget.category === category),
  );
  const createCategory = availableCategories.includes(selectedCategory)
    ? selectedCategory
    : availableCategories[0];

  const handleSaveBudget = async () => {
    const monthlyLimit = Number(monthlyLimitInput.replace(/,/g, '').trim());
    const category = editingBudget
      ? editingBudget.category as ApiExpenseCategory
      : createCategory;
    if (!category || !Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      setBudgetFormError('Choose a category and enter a monthly limit greater than zero.');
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

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Profile Card */}
      <View style={[styles.profileCard, SHADOWS.card]}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitials}>KA</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{userName || 'KharchaAI Account'}</Text>
          <Text style={styles.profileSub}>{userEmail || 'Signed in account'}</Text>
        </View>
      </View>

      {/* Monthly Budget Setting */}
      <View style={[styles.settingsSection, SHADOWS.subtle]}>
        <Text style={styles.sectionHeading}>Category Budgets</Text>
        <Text style={styles.sectionSubtitle}>Set a monthly limit for each spending category.</Text>
        {!!error && <TouchableOpacity onPress={onRetry}><Text style={styles.budgetErrorText}>{error} Tap to retry.</Text></TouchableOpacity>}
        <View style={styles.totalBudgetRow}>
          <Text style={styles.totalBudgetLabel}>Total monthly budget</Text>
          {loading ? <ActivityIndicator color={COLORS.royalBlue} size="small" /> : budgetStatusError || !budgetStatus ? (
            <Text style={styles.budgetUnavailable}>{budgetStatusError ? 'Unavailable' : 'No data'}</Text>
          ) : <Text style={styles.totalBudgetAmount}>Rs. {budgetStatus.total_budget_pkr.toLocaleString()}</Text>}
        </View>
        {!!budgetStatusError && <TouchableOpacity onPress={onRetry}><Text style={styles.budgetErrorText}>{budgetStatusError} Tap to retry.</Text></TouchableOpacity>}
        {!loading && budgetStatus?.overall_status === 'no_budget' && <Text style={styles.budgetStatusText}>No budgets are set for this month.</Text>}
        {!loading && budgetStatus?.overall_status === 'zero_limit' && <Text style={styles.budgetStatusText}>A budget has a zero limit; it is not treated as healthy.</Text>}
        {budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit' && (
          <Text style={styles.budgetStatusText}>
            Rs. {budgetStatus.total_spent_pkr.toLocaleString()} spent · Rs. {budgetStatus.total_remaining_pkr.toLocaleString()} remaining · {budgetStatus.overall_status.replace('_', ' ')}
          </Text>
        )}
        {budgets.map((budget) => (
          <View key={budget.budget_id} style={styles.budgetRow}>
            <View style={styles.budgetInfo}>
              <Text style={styles.budgetCategory}>{budget.category}</Text>
              <Text style={styles.budgetLimit}>Rs. {budget.monthly_limit.toLocaleString()}</Text>
            </View>
            <View style={styles.budgetActions}>
              <TouchableOpacity disabled={saving || loading || Boolean(error)} onPress={() => beginEdit(budget)} accessibilityRole="button" accessibilityLabel={`Edit ${budget.category} budget`}>
                <Text style={styles.budgetActionText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving || loading || Boolean(error)} onPress={() => setBudgetToDelete(budget)} accessibilityRole="button" accessibilityLabel={`Delete ${budget.category} budget`}>
                <Text style={styles.budgetDeleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
        {loading && budgets.length === 0 ? <ActivityIndicator color={COLORS.royalBlue} /> : null}

        <View style={styles.budgetForm}>
          <Text style={styles.formHeading}>{editingBudget ? `Edit ${editingBudget.category} budget` : 'Add a category budget'}</Text>
          {!editingBudget && (
            <View style={styles.categoryChoices}>
              {availableCategories.map((category) => (
                <TouchableOpacity
                  key={category}
                  disabled={saving || loading || Boolean(error)}
                  onPress={() => { setSelectedCategory(category); setBudgetFormError(null); }}
                  style={[styles.categoryChoice, createCategory === category && styles.categoryChoiceSelected]}
                >
                  <Text style={[styles.categoryChoiceText, createCategory === category && styles.categoryChoiceTextSelected]}>{category}</Text>
                </TouchableOpacity>
              ))}
              {availableCategories.length === 0 && <Text style={styles.budgetStatusText}>Every category already has a budget this month.</Text>}
            </View>
          )}
          <View style={styles.budgetInputRow}>
            <Text style={styles.pkrBadge}>Rs.</Text>
            <TextInput
              accessibilityLabel="Monthly category budget in rupees"
              style={styles.budgetTextInput}
              value={monthlyLimitInput}
              onChangeText={(value) => { setMonthlyLimitInput(value); setBudgetFormError(null); }}
              keyboardType="decimal-pad"
              placeholder="Monthly limit"
              editable={!saving && !loading && !error}
            />
            <TouchableOpacity
              style={[styles.saveBudgetBtn, (saving || loading || Boolean(error) || (!editingBudget && !createCategory)) && styles.disabledButton]}
              onPress={() => void handleSaveBudget()}
              disabled={saving || loading || Boolean(error) || (!editingBudget && !createCategory)}
              activeOpacity={0.8}
            >
              {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.saveBudgetBtnText}>{editingBudget ? 'Save' : 'Add'}</Text>}
            </TouchableOpacity>
          </View>
          {editingBudget && <TouchableOpacity onPress={cancelEdit} disabled={saving}><Text style={styles.cancelEditText}>Cancel edit</Text></TouchableOpacity>}
          {!!budgetFormError && <Text accessibilityRole="alert" style={styles.budgetErrorText}>{budgetFormError}</Text>}
        </View>
      </View>

      {/* Preferences Switches */}
      <View style={[styles.settingsSection, SHADOWS.subtle]}>
        <Text style={styles.sectionHeading}>Preferences</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Smart Price Alerts</Text>
            <Text style={styles.switchDesc}>Get alerted when utility slabs or prices spike</Text>
          </View>
          <Switch
            value={autoAlerts}
            onValueChange={setAutoAlerts}
            trackColor={{ false: COLORS.surfaceBorder, true: COLORS.royalBlue }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Offline Receipt Cache</Text>
            <Text style={styles.switchDesc}>Store offline expenses locally</Text>
          </View>
          <Switch
            value={offlineMode}
            onValueChange={setOfflineMode}
            trackColor={{ false: COLORS.surfaceBorder, true: COLORS.royalBlue }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <TouchableOpacity style={[styles.signOutButton, SHADOWS.subtle]} onPress={onSignOut} activeOpacity={0.8}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>

      <Modal transparent visible={Boolean(budgetToDelete)} animationType="fade" onRequestClose={() => setBudgetToDelete(null)}>
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmHeading}>Delete this budget?</Text>
            <Text style={styles.confirmBody}>
              {budgetToDelete ? `${budgetToDelete.category} budget · Rs. ${budgetToDelete.monthly_limit.toLocaleString()}` : ''}
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setBudgetToDelete(null)} disabled={saving}>
                <Text style={styles.cancelButtonText}>Keep budget</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDeleteButton} onPress={() => void confirmDelete()} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.confirmDeleteText}>Delete budget</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* About Box */}
      <View style={[styles.aboutCard, SHADOWS.subtle]}>
        <Text style={styles.aboutTitle}>KharchaAI Mobile</Text>
        <Text style={styles.aboutVersion}>Version 1.1.0 • DevFest Pakistan 2026</Text>
        <Text style={styles.aboutTagline}>Har Kharchay Ka Smart Hisaab</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(220, 230, 245, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  profileSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
  },
  settingsSection: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    marginBottom: SPACING.md,
    lineHeight: 16,
  },
  budgetStatusText: { color: COLORS.charcoalMuted, fontSize: 12, lineHeight: 19, marginTop: SPACING.xs },
  budgetErrorText: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginBottom: SPACING.xs },
  totalBudgetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.sm, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.surfaceBorder },
  totalBudgetLabel: { color: COLORS.charcoal, fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  totalBudgetAmount: { color: COLORS.royalBlue, fontSize: 16, fontWeight: TYPOGRAPHY.fontWeights.bold },
  budgetUnavailable: { color: COLORS.charcoalMuted, fontSize: 12 },
  budgetRow: { minHeight: 52, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  budgetInfo: { flex: 1, paddingVertical: SPACING.sm },
  budgetCategory: { color: COLORS.charcoal, fontSize: 12 },
  budgetLimit: { color: COLORS.charcoal, fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  budgetActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  budgetActionText: { color: COLORS.royalBlue, fontWeight: TYPOGRAPHY.fontWeights.semibold, fontSize: 12 },
  budgetDeleteText: { color: COLORS.danger, fontWeight: TYPOGRAPHY.fontWeights.semibold, fontSize: 12 },
  budgetForm: { marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.surfaceBorder },
  formHeading: { color: COLORS.charcoal, fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.bold, marginBottom: SPACING.sm },
  categoryChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginBottom: SPACING.sm },
  categoryChoice: { borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.surfaceBorder, paddingHorizontal: SPACING.sm, paddingVertical: 7, backgroundColor: COLORS.surfaceCard },
  categoryChoiceSelected: { borderColor: COLORS.royalBlue, backgroundColor: COLORS.iceBlue },
  categoryChoiceText: { color: COLORS.charcoalMuted, fontSize: 11 },
  categoryChoiceTextSelected: { color: COLORS.royalBlue, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  budgetInputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, overflow: 'hidden' },
  pkrBadge: { fontSize: 15, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.charcoal },
  budgetTextInput: { flex: 1, minWidth: 0, backgroundColor: COLORS.surfaceSubtle, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: 9, fontSize: 16, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.charcoal, borderWidth: 1, borderColor: COLORS.surfaceBorder },
  saveBudgetBtn: { flexShrink: 0, backgroundColor: COLORS.royalBlue, paddingHorizontal: SPACING.sm, paddingVertical: 10, borderRadius: RADIUS.sm, minWidth: 60, alignItems: 'center' },
  saveBudgetBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: TYPOGRAPHY.fontWeights.bold },
  disabledButton: { opacity: 0.5 },
  cancelEditText: { color: COLORS.charcoalMuted, fontSize: 12, marginTop: SPACING.sm },
  confirmOverlay: { flex: 1, backgroundColor: 'rgba(10, 20, 45, 0.55)', alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  confirmCard: { width: '100%', maxWidth: 380, backgroundColor: COLORS.surfaceCard, borderRadius: RADIUS.lg, padding: SPACING.lg },
  confirmHeading: { color: COLORS.charcoal, fontSize: 17, fontWeight: TYPOGRAPHY.fontWeights.bold },
  confirmBody: { color: COLORS.charcoalMuted, fontSize: 13, marginTop: SPACING.sm },
  confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm, marginTop: SPACING.lg },
  cancelButton: { borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.surfaceBorder, paddingHorizontal: SPACING.md, paddingVertical: 10 },
  cancelButtonText: { color: COLORS.charcoal, fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  confirmDeleteButton: { borderRadius: RADIUS.sm, backgroundColor: COLORS.danger, paddingHorizontal: SPACING.md, paddingVertical: 10, minWidth: 110, alignItems: 'center' },
  confirmDeleteText: { color: '#FFFFFF', fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  switchLabelCol: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.charcoal,
  },
  switchDesc: {
    fontSize: 11.5,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.surfaceBorder,
    marginVertical: SPACING.sm,
  },
  aboutCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  aboutTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  aboutVersion: {
    fontSize: 12,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  aboutTagline: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.royalBlue,
    marginTop: 4,
  },
  signOutButton: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  signOutText: {
    color: COLORS.danger,
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
});
