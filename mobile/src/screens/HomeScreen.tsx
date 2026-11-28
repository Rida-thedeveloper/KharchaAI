import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatCard } from '../components/StatCard';
import { CategoryPills } from '../components/CategoryPills';
import { TransactionRow } from '../components/TransactionRow';
import { Transaction, AIInsight } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface HomeScreenProps {
  totalSpent: number;
  monthlyBudget: number;
  transactions: Transaction[];
  insights: AIInsight[];
  onOpenScan: () => void;
  onOpenVoice: () => void;
  onOpenAddExpense: () => void;
  onOpenGrocery: () => void;
  onOpenInsights: () => void;
  onOpenTransactions: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  totalSpent,
  monthlyBudget,
  transactions,
  insights,
  onOpenScan,
  onOpenVoice,
  onOpenAddExpense,
  onOpenGrocery,
  onOpenInsights,
  onOpenTransactions,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const topInsight = insights[0];

  const filteredTransactions = transactions.filter((tx) =>
    selectedCategory === 'all' ? true : tx.category === selectedCategory
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* 1. Deep Navy Hero Section (Amount, Budget Bar & Circular Actions) */}
      <StatCard
        totalSpent={totalSpent}
        monthlyBudget={monthlyBudget}
        onOpenScan={onOpenScan}
        onOpenVoice={onOpenVoice}
        onOpenAddExpense={onOpenAddExpense}
        onOpenGrocery={onOpenGrocery}
      />

      {/* 2. Spending Categories Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Spending Categories</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>See All</Text>
        </TouchableOpacity>
      </View>

      <CategoryPills
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* 3. AI Proactive Alert Banner (Minimal & Clean) */}
      {topInsight && (
        <TouchableOpacity
          style={[styles.insightCard, SHADOWS.subtle]}
          onPress={onOpenInsights}
          activeOpacity={0.8}
        >
          <View style={styles.insightIconBox}>
            <Ionicons name="sparkles" size={18} color={COLORS.royalBlue} />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>{topInsight.title}</Text>
            <Text style={styles.insightDescription} numberOfLines={2}>
              {topInsight.description}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.charcoalLight} />
        </TouchableOpacity>
      )}

      {/* 4. Recent Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>View All ({transactions.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {filteredTransactions.slice(0, 5).map((tx) => (
          <TransactionRow key={tx.id} transaction={tx} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  seeAllText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.royalBlue,
  },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.royalBlue,
  },
  insightIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.iceBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  insightContent: {
    flex: 1,
    paddingRight: SPACING.xs,
  },
  insightTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  insightDescription: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  transactionsList: {
    paddingHorizontal: SPACING.base,
  },
});
