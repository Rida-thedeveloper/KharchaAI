import React, { useState } from 'react';
import { StyleSheet, View, SafeAreaView, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';

// Design System & Tokens
import { COLORS } from './src/theme/tokens';

// Types & Mock Data
import { Transaction, GroceryItem, AIInsight } from './src/types';
import {
  INITIAL_TRANSACTIONS,
  INITIAL_GROCERY_ITEMS,
  INITIAL_AI_INSIGHTS,
  SPENDING_COMPARISONS,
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

const getTodayLabel = () => {
  const today = new Date();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${weekdays[today.getDay()]}, ${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()}`;
};

export default function App() {
  // Navigation & Modal State
  const [currentTab, setCurrentTab] = useState<NavTab>('home');
  const [isScanActive, setIsScanActive] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);

  // Financial State
  const [monthlyBudget, setMonthlyBudget] = useState(65000);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [groceryItems, setGroceryItems] = useState<GroceryItem[]>(INITIAL_GROCERY_ITEMS);
  const [insights, setInsights] = useState<AIInsight[]>(INITIAL_AI_INSIGHTS);

  // Compute total spent
  const totalSpent = transactions.reduce((sum, tx) => sum + tx.amount, 0);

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

    setTransactions((prev) => [created, ...prev]);
    Alert.alert(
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

  return (
    <SafeAreaView style={styles.safeContainer}>
      <StatusBar style="dark" />

      {/* Deep Navy Top Header */}
      <Header
        title={currentTab === 'home' ? 'Hi, Ayesha!' : getHeaderTitle()}
        subtitle={currentTab === 'home' ? getTodayLabel() : undefined}
        showDetails={currentTab === 'home'}
        onOpenNotifications={() => {
          Alert.alert(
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
                totalSpent={totalSpent}
                monthlyBudget={monthlyBudget}
                transactions={transactions}
                insights={insights}
                onOpenScan={() => setIsScanActive(true)}
                onOpenVoice={() => setIsVoiceModalOpen(true)}
                onOpenGrocery={() => setCurrentTab('grocery')}
                onOpenInsights={() => setCurrentTab('insights')}
                onOpenTransactions={() => setCurrentTab('transactions')}
              />
            )}

            {currentTab === 'transactions' && (
              <TransactionsScreen
                transactions={transactions}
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
                insights={insights}
                comparisons={SPENDING_COMPARISONS}
              />
            )}

            {currentTab === 'settings' && (
              <SettingsScreen
                monthlyBudget={monthlyBudget}
                onUpdateBudget={(b) => {
                  setMonthlyBudget(b);
                  Alert.alert('Budget Updated', `Monthly budget set to Rs. ${b.toLocaleString()}`);
                }}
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
        onAddTransaction={handleAddTransaction}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.deepNavy,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});

