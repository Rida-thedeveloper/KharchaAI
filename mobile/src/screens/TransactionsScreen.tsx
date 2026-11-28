import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TransactionRow } from '../components/TransactionRow';
import { CategoryPills } from '../components/CategoryPills';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface TransactionsScreenProps {
  transactions: Transaction[];
  onOpenAddExpense: () => void;
}

export const TransactionsScreen: React.FC<TransactionsScreenProps> = ({
  transactions,
  onOpenAddExpense,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Filter transactions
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

  // Compute category totals
  const categoryTotals: { [key: string]: number } = {};
  transactions.forEach((tx) => {
    categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
  });

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Title & Add Button */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.screenTitle}>Kharchay (تمام اخراجات)</Text>
          <Text style={styles.screenSubtitle}>
            {filtered.length} transactions • Total: Rs. {totalFilteredAmount.toLocaleString()}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={onOpenAddExpense}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color={COLORS.textInverse} />
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={COLORS.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by store, item, or bill (e.g. Imtiaz, K-Electric)"
          placeholderTextColor={COLORS.textTertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.textTertiary} />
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
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color={COLORS.textTertiary} />
            <Text style={styles.emptyTitle}>No transactions found</Text>
            <Text style={styles.emptyText}>
              Try changing your category filter or search query.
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
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  screenTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  screenSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.brandPrimary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    gap: 4,
  },
  addButtonText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    marginHorizontal: SPACING.base,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    gap: SPACING.xs,
    marginVertical: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: TYPOGRAPHY.fontSizes.body,
    color: COLORS.textPrimary,
    padding: 0,
  },
  categoryPillsWrapper: {
    marginBottom: SPACING.sm,
  },
  listContainer: {
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.xs,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl,
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  emptyText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
});
