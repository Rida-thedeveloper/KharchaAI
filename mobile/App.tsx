import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, SafeAreaView, Alert, Text, Platform, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { User } from 'firebase/auth';

// Ensure Ionicons font is registered in browser DOM on web
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  try {
    const fontStyles = `
      @font-face {
        font-family: 'ionicons';
        src: url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Ionicons';
        src: url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
    `;
    const styleId = 'expo-vector-icons-fonts';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.type = 'text/css';
      style.appendChild(document.createTextNode(fontStyles));
      document.head.appendChild(style);
    }
  } catch (_) {}
}

// Design System & Tokens
import { COLORS } from './src/theme/tokens';

// Types & Mock Data
import { Transaction, GroceryItem } from './src/types';
import {
  INITIAL_GROCERY_ITEMS,
} from './src/data/mockData';

// Shared Components
import { Header } from './src/components/Header';
import { BottomNav, NavTab } from './src/components/BottomNav';
import { VoiceModal, type VoiceExpenseSaveInput } from './src/components/VoiceModal';
import { AddExpenseModal } from './src/components/AddExpenseModal';
import { EditExpenseModal } from './src/components/EditExpenseModal';

// Screens
import { HomeScreen } from './src/screens/HomeScreen';
import { TransactionsScreen } from './src/screens/TransactionsScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { GroceryScreen } from './src/screens/GroceryScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { AuthScreen } from './src/screens/AuthScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient, ApiError } from './src/services/apiClient';


import type {
  Expense,
  ExpenseCreate,
  ExpenseUpdate,
  MonthlyExpenseSummary,
  Budget,
  BudgetCreate,
  BudgetStatus,
  ExpenseCategory as ApiExpenseCategory,
  ReceiptConfirmationRequest,
  ReceiptConfirmationResponse,
  ApiGroceryItem,
  ApiGroceryItemCreate,
  ApiGroceryItemUpdate,
} from './src/types/api';

function toUiGroceryItem(apiItem: ApiGroceryItem): GroceryItem {
  return {
    id: apiItem.item_id,
    name: apiItem.name,
    urduName: apiItem.urdu_name ?? undefined,
    quantity: `${apiItem.quantity} ${apiItem.unit}`.trim(),
    estimatedPrice: apiItem.price,
    isEssential: apiItem.is_essential ?? true,
    checked: apiItem.checked ?? false,
    category: apiItem.category ?? 'Pantry',
  };
}

function toTransaction(expense: Expense): Transaction {
  const categoryMap: Record<ApiExpenseCategory, Transaction['category']> = {
    Groceries: 'groceries', Electricity: 'electricity', Gas: 'gas', Water: 'water',
    'Fuel & Transport': 'transport', Education: 'education', Healthcare: 'healthcare',
    'Home Maintenance': 'other', Entertainment: 'other', Other: 'other',
  };
  return {
    id: expense.expense_id,
    title: expense.title,
    category: categoryMap[expense.category],
    amount: expense.amount,
    date: new Date(expense.expense_date).toLocaleDateString(),
    source: expense.source,
    merchant: expense.merchant ?? undefined,
    notes: expense.notes ?? undefined,
  };
}

function toApiCategory(category: Transaction['category']): ApiExpenseCategory {
  const categoryMap: Record<Transaction['category'], ApiExpenseCategory> = {
    groceries: 'Groceries', electricity: 'Electricity', gas: 'Gas', water: 'Water',
    transport: 'Fuel & Transport', healthcare: 'Healthcare', education: 'Education', other: 'Other',
  };
  return categoryMap[category];
}

const getTodayLabel = () => {
  const today = new Date();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${weekdays[today.getDay()]}, ${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()}`;
};

function showAppAlert(title: string, message: string, buttons?: Parameters<typeof Alert.alert>[2]) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message, buttons);
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 768;
  const phoneWidth = isDesktopWeb
    ? Math.min(420, Math.max(380, Math.min(width - 48, (height - 48) * 420 / 844)))
    : undefined;
  const phoneHeight = phoneWidth ? Math.min(height - 48, phoneWidth * 844 / 420) : undefined;

  return (
    <View
      style={[
        styles.appViewport,
        Platform.OS === 'web' && { width, height },
        isDesktopWeb && styles.desktopViewport,
      ]}
    >
      <View
        style={[
          styles.appShell,
          isDesktopWeb && styles.desktopPhoneFrame,
          phoneWidth !== undefined && { width: phoneWidth, height: phoneHeight },
        ]}
      >
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </View>
    </View>
  );
}

function AppContent() {
  const auth = useAuth();

  if (auth.isLoading) {
    return (
      <View style={styles.authLoading}>
        <StatusBar style="light" />
        <ActivityIndicator color="#FFFFFF" size="large" />
        <Text style={styles.authLoadingText}>Preparing your secure account…</Text>
      </View>
    );
  }

  if (!auth.user) return <AuthScreen />;

  return (
    <AuthenticatedApp
      user={auth.user}
      onSignOut={async () => {
        try {
          await auth.signOut();
        } catch (error) {
          showAppAlert(
            'Sign out failed',
            error instanceof Error ? error.message : 'Please check your connection and try again.',
          );
        }
      }}
    />
  );
}

interface AuthenticatedAppProps {
  user: User;
  onSignOut: () => void;
}

function AuthenticatedApp({ user, onSignOut }: AuthenticatedAppProps) {
  // Navigation & Modal State
  const [appLanguage, setAppLanguage] = useState<'roman_urdu' | 'english' | 'urdu'>('roman_urdu');
  const [currentTab, setCurrentTab] = useState<NavTab>('home');
  const [isScanActive, setIsScanActive] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [expenseDeletingId, setExpenseDeletingId] = useState<string | null>(null);

  // Protected financial data is loaded only after Firebase has supplied the signed-in user.
  const [summary, setSummary] = useState<MonthlyExpenseSummary | null>(null);
  const [budgetStatus, setBudgetStatus] = useState<BudgetStatus | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [financialLoading, setFinancialLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [budgetStatusError, setBudgetStatusError] = useState<string | null>(null);
  const [expensesError, setExpensesError] = useState<string | null>(null);
  const [budgetsError, setBudgetsError] = useState<string | null>(null);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [groceryItems, setGroceryItems] = useState<GroceryItem[]>(INITIAL_GROCERY_ITEMS);

  const loadFinancialData = useCallback(async (showLoading = true) => {
    if (showLoading) setFinancialLoading(true);
    setDashboardError(null);
    setExpensesError(null);
    setBudgetsError(null);
    const month = new Date().getMonth() + 1;
    const year = new Date().getFullYear();
    const results = await Promise.allSettled([
      apiClient.get<MonthlyExpenseSummary>('analytics/monthly-summary', { query: { month, year, compare_previous: true } }),
      apiClient.get<BudgetStatus>('analytics/budget-status', { query: { month, year } }),
      apiClient.get<Expense[]>('expenses', { query: { limit: 200 } }),
      apiClient.get<Budget[]>('budgets', { query: { month, year } }),
      apiClient.get<ApiGroceryItem[]>('groceries', { query: { limit: 100 } }),
    ]);
    const errorMessage = (index: number) => {
      const result = results[index];
      if (result.status !== 'rejected') return null;
      return result.reason instanceof ApiError ? result.reason.message : 'Could not load this data. Please try again.';
    };
    setDashboardError(errorMessage(0) ?? errorMessage(1));
    setBudgetStatusError(errorMessage(1));
    setExpensesError(errorMessage(2));
    setBudgetsError(errorMessage(3));
    if (results[0].status === 'fulfilled') setSummary(results[0].value);
    else setSummary(null);
    if (results[1].status === 'fulfilled') setBudgetStatus(results[1].value);
    else setBudgetStatus(null);
    if (results[2].status === 'fulfilled') setTransactions(results[2].value.map(toTransaction));
    if (results[3].status === 'fulfilled') setBudgets(results[3].value);

    // Sync Grocery Items directly from database
    if (results[4].status === 'fulfilled') {
      const dbGroceries = results[4].value;
      if (dbGroceries.length > 0) {
        setGroceryItems(dbGroceries.map(toUiGroceryItem));
      } else {
        // Check if user has already seeded
        const seedKey = `kharcha_groceries_seeded_${user.uid}`;
        try {
          const alreadySeeded = await AsyncStorage.getItem(seedKey);
          if (!alreadySeeded) {
            await AsyncStorage.setItem(seedKey, 'true');
            // Seed initial items directly into Firestore so they exist in database
            const createdItems: GroceryItem[] = [];
            for (const initItem of INITIAL_GROCERY_ITEMS) {
              const numMatch = initItem.quantity.match(/^([\d.]+)\s*(.*)$/);
              const qtyNum = numMatch ? parseFloat(numMatch[1]) || 1.0 : 1.0;
              const unitStr = numMatch && numMatch[2] ? numMatch[2].trim() : 'pack';
              try {
                const created = await apiClient.post<ApiGroceryItem, ApiGroceryItemCreate>('groceries', {
                  name: initItem.name,
                  urdu_name: initItem.urduName ?? null,
                  quantity: qtyNum,
                  unit: unitStr,
                  price: initItem.estimatedPrice,
                  category: initItem.category,
                  is_essential: initItem.isEssential,
                  checked: initItem.checked,
                });
                createdItems.push(toUiGroceryItem(created));
              } catch (_) {}
            }
            if (createdItems.length > 0) {
              setGroceryItems(createdItems);
            }
          } else {
            setGroceryItems([]);
          }
        } catch (_) {
          setGroceryItems([]);
        }
      }
    }
    setFinancialLoading(false);
  }, []);

  useEffect(() => { void loadFinancialData(); }, [loadFinancialData, user.uid]);

  const handleAddExpense = async (newTx: Partial<Transaction>) => {
    if (!newTx.title || !newTx.amount) return;
    setExpenseSaving(true);
    try {
      const created = await apiClient.post<Expense, ExpenseCreate>('expenses', {
        title: newTx.title,
        amount: newTx.amount,
        user_id: user.uid,
        category: toApiCategory(newTx.category ?? 'other'),
        merchant: newTx.merchant ?? null,
        notes: newTx.notes ?? null,
        source: 'manual',
        payment_method: 'Cash',
      });
      setTransactions((prev) => [toTransaction(created), ...prev]);
      void loadFinancialData(false);
      showAppAlert('Expense Logged', `Rs. ${created.amount.toLocaleString()} added under ${created.title}.`);
    } catch (error) {
      // The modal displays this safe error inline; don't show a duplicate alert.
      throw error;
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleConfirmReceipt = async (uploadId: string, payload: ReceiptConfirmationRequest) => {
    const saved = await apiClient.post<ReceiptConfirmationResponse, ReceiptConfirmationRequest>(
      `receipts/${encodeURIComponent(uploadId)}/confirm`,
      payload,
    );
    // Optimistically add to transaction list so StatCard and list reflect it immediately
    const categoryMap: Record<string, Transaction['category']> = {
      Groceries: 'groceries', Electricity: 'electricity', Gas: 'gas', Water: 'water',
      'Fuel & Transport': 'transport', Education: 'education', Healthcare: 'healthcare',
      'Home Maintenance': 'other', Entertainment: 'other', Other: 'other',
    };
    const receiptTx: Transaction = {
      id: saved.expense_id,
      title: payload.merchant_name || `${payload.category} Receipt`,
      category: categoryMap[payload.category] || 'other',
      amount: saved.amount,
      date: new Date().toLocaleDateString(),
      source: 'receipt',
      merchant: saved.merchant ?? undefined,
      notes: payload.notes ?? undefined,
    };
    setTransactions((prev) => [receiptTx, ...prev]);
    void loadFinancialData(false);
    setIsScanActive(false);
    setCurrentTab('transactions');
    showAppAlert('Receipt expense saved', `Rs. ${saved.amount.toFixed(2)} was added to your transactions.`);
  };

  const handleOpenEditExpense = async (transaction: Transaction) => {
    if (editLoading || expenseSaving || expenseDeletingId) return;
    setEditLoading(true);
    try {
      const expense = await apiClient.get<Expense>(`expenses/${encodeURIComponent(transaction.id)}`);
      setEditingExpense(expense);
    } catch (error) {
      showAppAlert('Expense unavailable', error instanceof ApiError ? error.message : 'Could not load this expense. Please try again.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleUpdateExpense = async (payload: ExpenseUpdate) => {
    if (!editingExpense || expenseSaving) return;
    setExpenseSaving(true);
    try {
      const updated = await apiClient.patch<Expense, ExpenseUpdate>(
        `expenses/${encodeURIComponent(editingExpense.expense_id)}`,
        payload,
      );
      setTransactions((current) => current.map((tx) => tx.id === updated.expense_id ? toTransaction(updated) : tx));
      setEditingExpense(null);
      await loadFinancialData(false);
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleDeleteExpense = async (transaction: Transaction) => {
    if (expenseDeletingId || expenseSaving) return;
    setExpenseDeletingId(transaction.id);
    try {
      await apiClient.delete<void>(`expenses/${encodeURIComponent(transaction.id)}`);
      setTransactions((current) => current.filter((tx) => tx.id !== transaction.id));
      await loadFinancialData(false);
    } finally {
      setExpenseDeletingId(null);
    }
  };

  const handleSaveBudget = async (
    category: ApiExpenseCategory,
    monthlyLimit: number,
    existingBudget?: Budget,
  ) => {
    setBudgetSaving(true);
    const month = existingBudget?.month ?? new Date().getMonth() + 1;
    const year = existingBudget?.year ?? new Date().getFullYear();
    try {
      if (existingBudget) {
        await apiClient.patch<Budget, { monthly_limit: number }>(
          `budgets/${encodeURIComponent(existingBudget.budget_id)}`,
          { monthly_limit: monthlyLimit },
        );
      } else {
        // The backend uses deterministic IDs and POST is an upsert. Check fresh
        // data first so a stale Settings list cannot overwrite an existing budget.
        const currentBudgets = await apiClient.get<Budget[]>('budgets', { query: { month, year } });
        if (currentBudgets.some((budget) => budget.category === category)) {
          setBudgets(currentBudgets);
          throw new Error(`A ${category} budget already exists for this month. Edit that budget instead.`);
        }
        await apiClient.post<Budget, BudgetCreate>('budgets', {
          user_id: user.uid,
          category,
          monthly_limit: monthlyLimit,
          currency: 'PKR',
          month,
          year,
        });
      }
      await loadFinancialData(false);
      showAppAlert('Budget saved', `${category} budget set to Rs. ${monthlyLimit.toLocaleString()}.`);
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleDeleteBudget = async (budget: Budget) => {
    setBudgetSaving(true);
    try {
      await apiClient.delete(`budgets/${encodeURIComponent(budget.budget_id)}`);
      await loadFinancialData(false);
      showAppAlert('Budget deleted', `${budget.category} budget was deleted.`);
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleAddVoiceExpense = async (voiceExpense: VoiceExpenseSaveInput) => {
    if (expenseSaving) return;
    setExpenseSaving(true);
    try {
      const created = await apiClient.post<Expense, ExpenseCreate>('expenses', {
        title: voiceExpense.title,
        amount: voiceExpense.amount,
        user_id: user.uid,
        category: voiceExpense.category,
        merchant: voiceExpense.merchant,
        notes: null,
        source: 'voice',
        payment_method: 'Cash',
      });
      // Optimistically prepend so transactions list and StatCard update immediately
      setTransactions((prev) => [toTransaction(created), ...prev]);
      void loadFinancialData(false);
      showAppAlert('Voice expense saved', `Rs. ${created.amount.toLocaleString()} added under ${created.category}.`);
    } finally {
      setExpenseSaving(false);
    }
  };

  // Toggle Grocery Item Checked in Database
  const handleToggleGrocery = async (id: string) => {
    const item = groceryItems.find((it) => it.id === id);
    if (!item) return;
    const newChecked = !item.checked;
    setGroceryItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, checked: newChecked } : it))
    );
    try {
      await apiClient.patch<ApiGroceryItem, ApiGroceryItemUpdate>(
        `groceries/${encodeURIComponent(id)}`,
        { checked: newChecked }
      );
    } catch (err) {
      console.warn('Failed to update grocery item in database:', err);
    }
  };

  // Add Grocery Item to Database
  const handleAddGrocery = async (item: Partial<GroceryItem>) => {
    const name = item.name?.trim() || 'Grocery Item';
    const rawQty = item.quantity?.trim() || '1 pack';
    const numMatch = rawQty.match(/^([\d.]+)\s*(.*)$/);
    const qtyNum = numMatch ? parseFloat(numMatch[1]) || 1.0 : 1.0;
    const unitStr = numMatch && numMatch[2] ? numMatch[2].trim() : 'pack';
    const priceVal = item.estimatedPrice || 500;
    const categoryVal = item.category || 'Pantry';
    const isEssentialVal = item.isEssential ?? true;

    try {
      const created = await apiClient.post<ApiGroceryItem, ApiGroceryItemCreate>('groceries', {
        name,
        urdu_name: item.urduName ?? null,
        quantity: qtyNum,
        unit: unitStr,
        price: priceVal,
        category: categoryVal,
        is_essential: isEssentialVal,
        checked: false,
      });
      setGroceryItems((prev) => [toUiGroceryItem(created), ...prev]);
    } catch (err) {
      console.warn('Failed to save grocery item to database:', err);
      // Fallback local
      const fallbackItem: GroceryItem = {
        id: `g-${Date.now()}`,
        name,
        quantity: rawQty,
        estimatedPrice: priceVal,
        isEssential: isEssentialVal,
        checked: false,
        category: categoryVal,
      };
      setGroceryItems((prev) => [fallbackItem, ...prev]);
    }
  };

  // Delete Grocery Item permanently from Database
  const handleDeleteGrocery = async (id: string) => {
    setGroceryItems((prev) => prev.filter((item) => item.id !== id));
    try {
      await apiClient.delete<void>(`groceries/${encodeURIComponent(id)}`);
    } catch (err) {
      console.warn('Failed to delete grocery item from database:', err);
    }
  };

  // Screen Title for Header
  const getHeaderTitle = () => {
    if (isScanActive) return 'Scan Receipt';
    switch (currentTab) {
      case 'transactions':
        return 'Transactions';
      case 'grocery':
        return 'Grocery Plan';
      case 'insights':
        return 'AI Insights';
      case 'settings':
        return 'Settings';
      default:
        return 'KharchaAI';
    }
  };

  const displayName = user.displayName || user.email?.split('@')[0] || 'there';
  const profileInitials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'KA';

  return (
    <SafeAreaView style={styles.safeContainer}>
      <StatusBar style="dark" />

      {/* Header matching Reference Image 3 */}
      <Header
        title={currentTab === 'home' ? 'KharchaAI' : getHeaderTitle()}
        subtitle={
          currentTab === 'home'
            ? appLanguage === 'roman_urdu'
              ? `Khush Aamdeed, ${displayName}!`
              : appLanguage === 'urdu'
              ? `خوش آمدید، ${displayName}!`
              : `Hi welcome back, ${displayName}!`
            : undefined
        }
        showDetails={currentTab === 'home'}
        profileInitials={profileInitials}
        currentLanguage={appLanguage}
        onSelectLanguage={setAppLanguage}
        onOpenNotifications={() => {
          showAppAlert(
            'KharchaAI Notifications',
            '• Cooking Oil rose +18% in local markets.\n• Electricity: 342 units consumed (approaching higher tariff slab).\n• Grocery budget is 62% utilized.',
            [{ text: 'Dismiss' }]
          );
        }}
        onOpenProfile={() => {
          setIsScanActive(false);
          setCurrentTab('settings');
        }}
        onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
      />

      {/* Main Screen Content View */}
      <View style={styles.contentContainer}>
        {isScanActive ? (
          <ScanScreen
            onConfirmReceipt={handleConfirmReceipt}
            onOpenVoice={() => setIsVoiceModalOpen(true)}
            onOpenManualEntry={() => setIsAddExpenseModalOpen(true)}
          />
        ) : (
          <>
            {currentTab === 'home' && (
              <HomeScreen
                summary={summary}
                budgetStatus={budgetStatus}
                budgetStatusError={budgetStatusError}
                transactions={transactions}
                loading={financialLoading}
                error={dashboardError}
                onRetry={() => void loadFinancialData()}
                onOpenScan={() => setIsScanActive(true)}
                onOpenVoice={() => setIsVoiceModalOpen(true)}
                onOpenGrocery={() => setCurrentTab('grocery')}
                onOpenTransactions={() => setCurrentTab('transactions')}
                language={appLanguage}
              />
            )}

            {currentTab === 'transactions' && (
              <TransactionsScreen
                transactions={transactions}
                loading={financialLoading}
                error={expensesError}
                onRetry={() => void loadFinancialData()}
                onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
                onEditExpense={(transaction) => void handleOpenEditExpense(transaction)}
                onDeleteExpense={handleDeleteExpense}
                deletingExpenseId={expenseDeletingId}
              />
            )}

            {currentTab === 'grocery' && (
              <GroceryScreen
                groceryItems={groceryItems}
                onToggleItem={handleToggleGrocery}
                onAddItem={handleAddGrocery}
                onDeleteItem={handleDeleteGrocery}
                groceryBudget={budgets.find((b) => b.category === 'Groceries')?.monthly_limit}
                actualSpent={summary?.category_breakdown?.['Groceries']?.amount_pkr}
              />
            )}

            {currentTab === 'insights' && (
              <InsightsScreen
                summary={summary}
                budgetStatus={budgetStatus}
                transactions={transactions}
                dataLoading={financialLoading}
                dataError={dashboardError ?? budgetsError}
                onRetryData={() => void loadFinancialData()}
              />
            )}

            {currentTab === 'settings' && (
              <SettingsScreen
                budgets={budgets}
                budgetStatus={budgetStatus}
                budgetStatusError={budgetStatusError}
                loading={financialLoading}
                error={budgetsError}
                saving={budgetSaving}
                userName={user.displayName}
                userEmail={user.email}
                onSignOut={onSignOut}
                onRetry={() => void loadFinancialData()}
                onSaveBudget={handleSaveBudget}
                onDeleteBudget={handleDeleteBudget}
              />
            )}
          </>
        )}
      </View>

      {/* Floating Bottom Navigation (Center button triggers Urdu Voice Audio) */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setIsScanActive(false);
          setCurrentTab(tab);
        }}
        onOpenAddExpense={() => setIsVoiceModalOpen(true)}
        language={appLanguage}
      />

      {/* Urdu Voice Modal */}
      <VoiceModal
        visible={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onAddTransaction={handleAddVoiceExpense}
      />

      {/* Add Expense Modal */}
      <AddExpenseModal
        visible={isAddExpenseModalOpen}
        onClose={() => setIsAddExpenseModalOpen(false)}
        onAddTransaction={handleAddExpense}
        saving={expenseSaving}
      />
      <EditExpenseModal
        expense={editingExpense}
        saving={expenseSaving}
        onClose={() => { if (!expenseSaving) setEditingExpense(null); }}
        onSave={handleUpdateExpense}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  appViewport: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  desktopViewport: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF0F8',
    padding: 20,
  },
  appShell: {
    flex: 1,
    minHeight: 0,
  },
  desktopPhoneFrame: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    borderWidth: 1,
    borderColor: '#E2E4EE',
    borderRadius: 44,
    overflow: 'hidden',
    backgroundColor: '#F6F6FC',
    shadowColor: '#1A1A2E',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 12,
  },
  authLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.deepNavy,
    gap: 12,
  },
  authLoadingText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  safeContainer: {
    flex: 1,
    backgroundColor: '#F6F6FC',
  },
  contentContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});

