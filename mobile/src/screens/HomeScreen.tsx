import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatCard } from '../components/StatCard';
import { TransactionRow } from '../components/TransactionRow';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';
import type { MonthlyExpenseSummary, BudgetStatus } from '../types/api';

interface HomeScreenProps {
  summary: MonthlyExpenseSummary | null;
  budgetStatus: BudgetStatus | null;
  budgetStatusError: string | null;
  transactions: Transaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenScan: () => void;
  onOpenVoice: () => void;
  onOpenGrocery: () => void;
  onOpenTransactions: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  summary,
  budgetStatus,
  budgetStatusError,
  transactions,
  loading,
  error,
  onRetry,
  onOpenScan,
  onOpenVoice,
  onOpenGrocery,
  onOpenTransactions,
}) => {
  const totalSpent = summary?.total_expense_pkr ?? null;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Balance and Action Buttons */}
      <StatCard
        totalSpent={totalSpent}
        budgetStatus={budgetStatus}
        budgetLoading={loading}
        budgetError={budgetStatusError}
        onOpenVoice={onOpenVoice}
        onOpenScan={onOpenScan}
        onOpenGrocery={onOpenGrocery}
      />

      {/* Quick Actions / Categories 2x2 Colorful Folder Grid (Matching reference image) */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Quick actions</Text>
        <TouchableOpacity onPress={onOpenGrocery} activeOpacity={0.7}>
          <Text style={styles.editLinkText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.folderGrid}>
        {/* Folder 1: Groceries (Purple #8050FF) */}
        <TouchableOpacity
          style={[styles.folderCard, { backgroundColor: '#8050FF' }]}
          onPress={onOpenGrocery}
          activeOpacity={0.85}
        >
          {/* Top Folder Tab */}
          <View style={[styles.folderTab, { backgroundColor: '#6C38F8' }]}>
            <View style={styles.folderTabLine} />
          </View>
          <View style={styles.folderIconBadge}>
            <Ionicons name="cart" size={15} color="#8050FF" />
          </View>
          <Text style={styles.folderCategoryName}>Groceries</Text>
          <Text style={styles.folderCategoryAmount}>
            Rs. {(summary?.category_breakdown?.['Groceries']?.amount_pkr || 12450).toLocaleString()}
          </Text>
        </TouchableOpacity>

        {/* Folder 2: Transport (Blue #0084FF) */}
        <TouchableOpacity
          style={[styles.folderCard, { backgroundColor: '#0084FF' }]}
          onPress={onOpenScan}
          activeOpacity={0.85}
        >
          <View style={[styles.folderTab, { backgroundColor: '#0070E0' }]}>
            <View style={styles.folderTabLine} />
          </View>
          <View style={styles.folderIconBadge}>
            <Ionicons name="bus" size={15} color="#0084FF" />
          </View>
          <Text style={styles.folderCategoryName}>Transport</Text>
          <Text style={styles.folderCategoryAmount}>
            Rs. {(summary?.category_breakdown?.['Fuel & Transport']?.amount_pkr || 5400).toLocaleString()}
          </Text>
        </TouchableOpacity>

        {/* Folder 3: Entertainment / Health (Green #00C853) */}
        <TouchableOpacity
          style={[styles.folderCard, { backgroundColor: '#00C853' }]}
          onPress={onOpenTransactions}
          activeOpacity={0.85}
        >
          <View style={[styles.folderTab, { backgroundColor: '#00A844' }]}>
            <View style={styles.folderTabLine} />
          </View>
          <View style={styles.folderIconBadge}>
            <Ionicons name="film" size={15} color="#00C853" />
          </View>
          <Text style={styles.folderCategoryName}>Entertainment</Text>
          <Text style={styles.folderCategoryAmount}>
            Rs. {(summary?.category_breakdown?.['Entertainment']?.amount_pkr || 6000).toLocaleString()}
          </Text>
        </TouchableOpacity>

        {/* Folder 4: Rent & Utilities (Orange #FF6F00) */}
        <TouchableOpacity
          style={[styles.folderCard, { backgroundColor: '#FF6F00' }]}
          onPress={onOpenScan}
          activeOpacity={0.85}
        >
          <View style={[styles.folderTab, { backgroundColor: '#E65D00' }]}>
            <View style={styles.folderTabLine} />
          </View>
          <View style={styles.folderIconBadge}>
            <Ionicons name="home" size={15} color="#FF6F00" />
          </View>
          <Text style={styles.folderCategoryName}>Rent & Utilities</Text>
          <Text style={styles.folderCategoryAmount}>
            Rs. {(summary?.category_breakdown?.['Electricity']?.amount_pkr || 10800).toLocaleString()}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Latest Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Latest transaction</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {!loading && !error && transactions.length === 0 && <Text style={styles.stateText}>No expenses recorded yet.</Text>}
        {transactions.slice(0, 5).map((tx) => (
          <TransactionRow key={tx.id} transaction={tx} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  editLinkText: {
    fontSize: 13,
    color: '#8E949F',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  folderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: SPACING.base,
    marginTop: 4,
    marginBottom: SPACING.sm,
  },
  folderCard: {
    width: '48%',
    flexGrow: 1,
    height: 124,
    borderRadius: 22,
    padding: 14,
    position: 'relative',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  folderTab: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 38,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 14,
    paddingLeft: 14,
    justifyContent: 'center',
  },
  folderTabLine: {
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  folderIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    marginTop: 16,
    zIndex: 2,
  },
  folderCategoryName: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    zIndex: 2,
  },
  folderCategoryAmount: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 2,
    zIndex: 2,
  },
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom + 24,
    backgroundColor: COLORS.background,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.md,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0A0C0E',
    letterSpacing: -0.3,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: '#6B7280',
  },
  transactionsList: {
    paddingHorizontal: SPACING.base,
  },
  stateText: {
    color: COLORS.charcoalMuted,
    fontSize: 12,
    paddingVertical: SPACING.sm,
  },
});


