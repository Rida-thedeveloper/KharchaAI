import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TransactionRow } from '../components/TransactionRow';
import { CategoryPills } from '../components/CategoryPills';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface TransactionsScreenProps {
  transactions: Transaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenAddExpense: () => void;
}

export const TransactionsScreen: React.FC<TransactionsScreenProps> = ({
  transactions,
  loading,
  error,
  onRetry,
  onOpenAddExpense,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const filtered = transactions.filter((tx) => {
    const matchesCategory =
      selectedCategory === 'all' || tx.category === selectedCategory;
    const matchesSearch =
      tx.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.merchant && tx.merchant.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.notes && tx.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const totalFilteredAmount = filtered.reduce((sum, tx) => sum + tx.amount, 0);

  const categoryTotals: { [key: string]: number } = {};
  transactions.forEach((tx) => {
    categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
  });

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Header & Add Action */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.screenTitle}>Transactions</Text>
          <Text style={styles.screenSubtitle}>
            {loading ? 'Loading expenses…' : error ? 'Expenses unavailable' : `${filtered.length} entries • Total: Rs. ${totalFilteredAmount.toLocaleString()}`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={onOpenAddExpense}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Add Expense</Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={COLORS.charcoalLight} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by store or expense..."
          placeholderTextColor={COLORS.charcoalLight}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.charcoalLight} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Pills Filter */}
      <View style={styles.categoryPillsWrapper}>
        <CategoryPills
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categoriesWithTotals={categoryTotals}
        />
      </View>

      {/* Transactions List */}
      <View style={styles.listContainer}>
        {loading ? <View style={styles.emptyState}><ActivityIndicator color={COLORS.royalBlue} /><Text style={styles.emptyText}>Loading expenses…</Text></View> : error ? (
          <TouchableOpacity onPress={onRetry} style={styles.emptyState}><Text style={styles.errorText}>{error}</Text><Text style={styles.emptyText}>Tap to retry.</Text></TouchableOpacity>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={44} color={COLORS.charcoalLight} />
            <Text style={styles.emptyTitle}>No matching transactions</Text>
            <Text style={styles.emptyText}>
              {transactions.length === 0 ? 'No expenses have been recorded yet.' : 'Adjust your category filter or search keywords.'}
            </Text>
          </View>
        ) : (
          filtered.map((tx) => <TransactionRow key={tx.id} transaction={tx} />)
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.base,
    paddingBottom: SPACING.xs,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.deepNavy,
  },
  screenSubtitle: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    gap: 4,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.charcoal,
    padding: 0,
  },
  categoryPillsWrapper: {
    marginBottom: SPACING.sm,
  },
  listContainer: {
    paddingHorizontal: SPACING.base,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
    marginTop: SPACING.sm,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.charcoalLight,
    marginTop: 4,
  },
  errorText: { color: COLORS.danger, fontSize: 13, textAlign: 'center' },
});
