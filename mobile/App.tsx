import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, SafeAreaView, Alert, Text, Platform, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { User } from 'firebase/auth';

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
import { VoiceModal } from './src/components/VoiceModal';
import { AddExpenseModal } from './src/components/AddExpenseModal';

// Screens
import { HomeScreen } from './src/screens/HomeScreen';
import { TransactionsScreen } from './src/screens/TransactionsScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { GroceryScreen } from './src/screens/GroceryScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { apiClient, ApiError } from './src/services/apiClient';
import type { Expense, ExpenseCreate, MonthlyExpenseSummary, Budget, BudgetCreate, BudgetStatus, ExpenseCategory as ApiExpenseCategory } from './src/types/api';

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
    ? Math.max(180, Math.min(390, width - 80, (height - 80) * 390 / 844))
    : undefined;
  const phoneHeight = phoneWidth ? phoneWidth * 844 / 390 : undefined;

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
  const [currentTab, setCurrentTab] = useState<NavTab>('home');
  const [isScanActive, setIsScanActive] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);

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

  // Add Transaction Handler
  const handleAddTransaction = (newTx: Partial<Transaction>) => {
    const created: Transaction = {
      id: `tx-${Date.now()}`,
      title: newTx.title || 'General Expense',
      category: newTx.category || 'other',
      amount: newTx.amount || 0,
      date: newTx.date || 'Today',
      time: 'Just now',
      source: newTx.source || 'manual',
      merchant: newTx.merchant,
      notes: newTx.notes,
      isUnusual: newTx.isUnusual || false,
    };

    // Voice and receipt flows are not connected to the backend in this phase.
    // Keep their existing demo behavior out of the authenticated expense list.
    showAppAlert(
      'Expense Logged',
      `Rs. ${created.amount.toLocaleString()} added under ${created.title}.`,
      [{ text: 'OK' }]
    );
  };

  // Toggle Grocery Item Checked
  const handleToggleGrocery = (id: string) => {
    setGroceryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  // Add Grocery Item
  const handleAddGrocery = (item: Partial<GroceryItem>) => {
    const newItem: GroceryItem = {
      id: `g-${Date.now()}`,
      name: item.name || 'Grocery Item',
      quantity: item.quantity || '1 pack',
      estimatedPrice: item.estimatedPrice || 500,
      isEssential: item.isEssential ?? true,
      checked: false,
      category: item.category || 'Pantry',
    };
    setGroceryItems((prev) => [newItem, ...prev]);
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

      {/* Deep Navy Top Header */}
      <Header
        title={currentTab === 'home' ? `Hi, ${displayName}!` : getHeaderTitle()}
        subtitle={currentTab === 'home' ? getTodayLabel() : undefined}
        showDetails={currentTab === 'home'}
        profileInitials={profileInitials}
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
      />

      {/* Main Screen Content View */}
      <View style={styles.contentContainer}>
        {isScanActive ? (
          <ScanScreen
            onAddTransaction={(tx) => {
              handleAddTransaction(tx);
              setIsScanActive(false);
              setCurrentTab('transactions');
            }}
            onOpenVoice={() => setIsVoiceModalOpen(true)}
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
              />
            )}

            {currentTab === 'transactions' && (
              <TransactionsScreen
                transactions={transactions}
                loading={financialLoading}
                error={expensesError}
                onRetry={() => void loadFinancialData()}
                onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
              />
            )}

            {currentTab === 'grocery' && (
              <GroceryScreen
                groceryItems={groceryItems}
                onToggleItem={handleToggleGrocery}
                onAddItem={handleAddGrocery}
              />
            )}

            {currentTab === 'insights' && (
              <InsightsScreen
                summary={summary}
                budgetStatus={budgetStatus}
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

      {/* Floating Bottom Navigation */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setIsScanActive(false);
          setCurrentTab(tab);
        }}
        onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
      />

      {/* Urdu Voice Modal */}
      <VoiceModal
        visible={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onAddTransaction={handleAddTransaction}
      />

      {/* Add Expense Modal */}
      <AddExpenseModal
        visible={isAddExpenseModalOpen}
        onClose={() => setIsAddExpenseModalOpen(false)}
        onAddTransaction={handleAddExpense}
        saving={expenseSaving}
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
    backgroundColor: '#E9EEF7',
    padding: 24,
  },
  appShell: {
    flex: 1,
    minHeight: 0,
  },
  desktopPhoneFrame: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    borderWidth: 9,
    borderColor: '#14213D',
    borderRadius: 50,
    overflow: 'hidden',
    backgroundColor: COLORS.deepNavy,
    shadowColor: '#102B5C',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.24,
    shadowRadius: 30,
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
    backgroundColor: COLORS.deepNavy,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});

