import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, SafeAreaView, Text, Platform, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { User } from 'firebase/auth';

// Design System, Motion & Feedback
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { FadeIn } from './src/motion';
import { AmbientBackground, FeedbackProvider, useFeedback } from './src/ui';
import { Breathe } from './src/motion';
import { LinearGradient } from 'expo-linear-gradient';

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


import { FONT, FONT_ASSETS } from './src/theme/fonts';
import { useFonts } from 'expo-font';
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
    isoDate: expense.expense_date,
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

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      if (!document.getElementById('kharcha-google-fonts')) {
        const linkPreconnect1 = document.createElement('link');
        linkPreconnect1.rel = 'preconnect';
        linkPreconnect1.href = 'https://fonts.googleapis.com';
        document.head.appendChild(linkPreconnect1);

        const linkPreconnect2 = document.createElement('link');
        linkPreconnect2.rel = 'preconnect';
        linkPreconnect2.href = 'https://fonts.gstatic.com';
        linkPreconnect2.crossOrigin = 'anonymous';
        document.head.appendChild(linkPreconnect2);

        const linkFont = document.createElement('link');
        linkFont.id = 'kharcha-google-fonts';
        linkFont.rel = 'stylesheet';
        linkFont.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
        document.head.appendChild(linkFont);
      }

      if (!document.getElementById('expo-vector-icons-fonts')) {
        const style = document.createElement('style');
        style.id = 'expo-vector-icons-fonts';
        style.textContent = `
          @font-face {
            font-family: 'ionicons';
            src: url('/fonts/Ionicons.ttf') format('truetype'),
                 url('/Ionicons.ttf') format('truetype');
            font-weight: normal;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Ionicons';
            src: url('/fonts/Ionicons.ttf') format('truetype'),
                 url('/Ionicons.ttf') format('truetype');
            font-weight: normal;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'PlusJakartaSans_400Regular';
            src: local('Plus Jakarta Sans Regular'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_400Regular.ttf') format('truetype');
            font-weight: 100 900;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'PlusJakartaSans_500Medium';
            src: local('Plus Jakarta Sans Medium'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_500Medium.ttf') format('truetype');
            font-weight: 100 900;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'PlusJakartaSans_600SemiBold';
            src: local('Plus Jakarta Sans SemiBold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_600SemiBold.ttf') format('truetype');
            font-weight: 100 900;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'PlusJakartaSans_700Bold';
            src: local('Plus Jakarta Sans Bold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_700Bold.ttf') format('truetype');
            font-weight: 100 900;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'PlusJakartaSans_800ExtraBold';
            src: local('Plus Jakarta Sans ExtraBold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_800ExtraBold.ttf') format('truetype');
            font-weight: 100 900;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Plus Jakarta Sans';
            src: local('Plus Jakarta Sans Regular'), url('/fonts/PlusJakartaSans_400Regular.ttf') format('truetype');
            font-weight: 400;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Plus Jakarta Sans';
            src: local('Plus Jakarta Sans Medium'), url('/fonts/PlusJakartaSans_500Medium.ttf') format('truetype');
            font-weight: 500;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Plus Jakarta Sans';
            src: local('Plus Jakarta Sans SemiBold'), url('/fonts/PlusJakartaSans_600SemiBold.ttf') format('truetype');
            font-weight: 600;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Plus Jakarta Sans';
            src: local('Plus Jakarta Sans Bold'), url('/fonts/PlusJakartaSans_700Bold.ttf') format('truetype');
            font-weight: 700;
            font-style: normal;
            font-display: swap;
          }
          @font-face {
            font-family: 'Plus Jakarta Sans';
            src: local('Plus Jakarta Sans ExtraBold'), url('/fonts/PlusJakartaSans_800ExtraBold.ttf') format('truetype');
            font-weight: 800;
            font-style: normal;
            font-display: swap;
          }
          * {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
          body, #root, button, input, select, textarea {
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          }
          [style*="PlusJakartaSans_700Bold"], [style*="PlusJakartaSans_800ExtraBold"] {
            font-weight: 700 !important;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  const [fontsLoaded, fontError] = useFonts({ ...FONT_ASSETS, ...Ionicons.font });
  // Hold the first frame until Plus Jakarta Sans & Ionicons are ready (falls through on error).
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: '#090A13' }} />;
  return (
    <ThemeProvider>
      <AppFrame />
    </ThemeProvider>
  );
}

function AppFrame() {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();

  // Desktop framing: ONLY apply on web when width is 600px or wider (desktop, laptop, wide monitors).
  // On all mobile screens (width < 600px, e.g. iPhone, Samsung, Pixel), the app is 100% full-width,
  // edge-to-edge and natively responsive without fake phone borders or padding.
  const isDesktopWeb = Platform.OS === 'web' && width >= 600;
  // Sleek iPhone proportions (385px width x max 812px height) - never stretched
  const desktopWidth = isDesktopWeb ? 385 : undefined;
  const desktopHeight = isDesktopWeb ? Math.min(812, Math.max(620, height - 48)) : undefined;

  return (
    <View
      style={[
        styles.appViewport,
        { backgroundColor: isDesktopWeb ? (isDark ? '#05060C' : '#E6E4F4') : colors.background },
        isDesktopWeb && styles.desktopViewport,
      ]}
    >
      <View
        style={[
          styles.appShell,
          { backgroundColor: colors.background },
          isDesktopWeb && [
            styles.desktopPhoneFrame,
            {
              backgroundColor: colors.background,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              width: desktopWidth,
              height: desktopHeight,
            },
          ],
        ]}
      >
        <FeedbackProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </FeedbackProvider>
      </View>
    </View>
  );
}

function AppContent() {
  const auth = useAuth();
  const { colors, gradients, isDark } = useTheme();
  const { toast } = useFeedback();

  if (auth.isLoading) {
    return (
      <View style={[styles.authLoading, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AmbientBackground />
        <Breathe>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.splashLogo}>
            <Text style={styles.splashLogoText}>K</Text>
          </LinearGradient>
        </Breathe>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.authLoadingText, { color: colors.textSecondary }]}>Aapka hisab tayyar ho raha hai…</Text>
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
          toast({
            kind: 'error',
            title: 'Sign out failed',
            message: error instanceof Error ? error.message : 'Please check your connection and try again.',
          });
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
  const { colors, isDark } = useTheme();
  const { toast } = useFeedback();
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
      toast({ kind: 'success', title: 'Kharcha save ho gaya! 🎉', message: `Rs ${created.amount.toLocaleString()} · ${created.title}`, celebrate: true });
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
      isoDate: payload.receipt_date ? `${payload.receipt_date}T00:00:00.000Z` : new Date().toISOString(),
      source: 'receipt',
      merchant: saved.merchant ?? undefined,
      notes: payload.notes ?? undefined,
    };
    setTransactions((prev) => [receiptTx, ...prev]);
    void loadFinancialData(false);
    setIsScanActive(false);
    setCurrentTab('transactions');
    toast({ kind: 'success', title: 'Receipt khaate mein! 🧾', message: `Rs ${saved.amount.toFixed(2)} aapke transactions mein add ho gaye.`, celebrate: true });
  };

  const handleOpenEditExpense = async (transaction: Transaction) => {
    if (editLoading || expenseSaving || expenseDeletingId) return;
    setEditLoading(true);
    try {
      const expense = await apiClient.get<Expense>(`expenses/${encodeURIComponent(transaction.id)}`);
      setEditingExpense(expense);
    } catch (error) {
      toast({ kind: 'error', title: 'Expense unavailable', message: error instanceof ApiError ? error.message : 'Could not load this expense. Please try again.' });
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
      toast({ kind: 'success', title: 'Update ho gaya ✏️', message: updated.title });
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
      toast({ kind: 'info', title: 'Kharcha delete ho gaya', message: transaction.title });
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
      toast({ kind: 'success', title: 'Budget set! 🎯', message: `${category} · Rs ${monthlyLimit.toLocaleString()} har mahine`, celebrate: !existingBudget });
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleDeleteBudget = async (budget: Budget) => {
    setBudgetSaving(true);
    try {
      await apiClient.delete(`budgets/${encodeURIComponent(budget.budget_id)}`);
      await loadFinancialData(false);
      toast({ kind: 'info', title: 'Budget delete ho gaya', message: `${budget.category} budget hata diya gaya.` });
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleAddVoiceExpense = async (
    voiceExpense: VoiceExpenseSaveInput,
    options?: { silent?: boolean; batchCount?: number },
  ) => {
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
      if (!options?.silent) {
        void loadFinancialData(false);
        const batchCount = options?.batchCount ?? 1;
        toast({
          kind: 'success',
          title: batchCount > 1 ? `${batchCount} kharchay save ho gaye! 🎙️` : 'Awaaz se save! 🎙️',
          message:
            batchCount > 1
              ? 'Voice note se saaray items transactions mein add ho gaye.'
              : `Rs ${created.amount.toLocaleString()} · ${created.category}`,
          celebrate: true,
        });
      }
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
  const L = (roman: string, english: string, urdu: string) =>
    appLanguage === 'urdu' ? urdu : appLanguage === 'english' ? english : roman;
  const getHeaderTitle = (): { title: string; subtitle?: string } => {
    if (isScanActive) return { title: L('Bill Scan', 'Scan Receipt', 'بل اسکین'), subtitle: L('AI receipt parhe ga', 'AI reads your receipt', 'اے آئی رسید پڑھے گا') };
    switch (currentTab) {
      case 'transactions':
        return { title: L('Kharchay', 'Transactions', 'اخراجات'), subtitle: L('Sab hisab ek jagah', 'Every rupee, in one place', 'سارا حساب ایک جگہ') };
      case 'grocery':
        return { title: L('Rashan Plan', 'Grocery Plan', 'راشن پلان'), subtitle: L('Mahine ka sauda', 'Monthly pantry list', 'مہینے کا سودا') };
      case 'insights':
        return { title: L('AI Hisab', 'AI Insights', 'اے آئی جائزہ'), subtitle: L('Aapka financial auditor', 'Your financial auditor', 'آپ کا مالی آڈیٹر') };
      case 'settings':
        return { title: L('Profile', 'Profile', 'پروفائل'), subtitle: L('Budget aur settings', 'Budgets & settings', 'بجٹ اور ترتیبات') };
      default:
        return { title: 'KharchaAI' };
    }
  };
  const headerInfo = getHeaderTitle();
  const screenKey = isScanActive ? 'scan' : currentTab;

  const displayName = user.displayName || user.email?.split('@')[0] || 'there';
  const profileInitials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'KA';

  return (
    <SafeAreaView style={[styles.safeContainer, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AmbientBackground />

      <Header
        title={headerInfo.title}
        subtitle={headerInfo.subtitle}
        displayName={displayName}
        isHome={currentTab === 'home' && !isScanActive}
        profileInitials={profileInitials}
        currentLanguage={appLanguage}
        onSelectLanguage={setAppLanguage}
        onOpenProfile={() => {
          setIsScanActive(false);
          setCurrentTab('settings');
        }}
        onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
      />

      {/* Main Screen Content View — each tab glides in */}
      <FadeIn key={screenKey} style={styles.contentContainer} duration={320} distance={14}>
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
                onOpenInsights={() => setCurrentTab('insights')}
                onOpenBudgets={() => setCurrentTab('settings')}
                onOpenAddExpense={() => setIsAddExpenseModalOpen(true)}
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
                appLanguage={appLanguage}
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
      </FadeIn>

      {/* Floating Bottom Navigation (Center button triggers Urdu Voice Audio) */}
      <BottomNav
        currentTab={isScanActive || currentTab === 'grocery' ? null : currentTab}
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
  },
  desktopViewport: {
    alignItems: 'center',
    justifyContent: 'center',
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
    borderWidth: 1,
    borderRadius: 40,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22,
    shadowRadius: 32,
    elevation: 10,
  },
  authLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  splashLogo: {
    width: 84,
    height: 84,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogoText: {
    color: '#FFFFFF',
    fontSize: 42,
    fontFamily: FONT.black,
  },
  authLoadingText: {
    fontSize: 14,
    fontFamily: FONT.semibold,
  },
  safeContainer: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
});
