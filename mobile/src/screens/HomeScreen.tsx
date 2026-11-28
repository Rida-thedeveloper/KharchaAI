import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatCard } from '../components/StatCard';
import { ActionTile } from '../components/ActionTile';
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
  const topInsight = insights[0];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* 1. Monthly Spending & Budget Card */}
      <StatCard totalSpent={totalSpent} monthlyBudget={monthlyBudget} />

      {/* 2. Quick AI Action Tiles */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Smart Financial Actions</Text>
        <Text style={styles.sectionUrdu}>فوری اقدامات</Text>
      </View>

      <View style={styles.actionsGrid}>
        <ActionTile
          title="Scan Receipt"
          urduSubtitle="رسید اسکین کریں"
          icon="camera-outline"
          badge="OCR AI"
          color={COLORS.brandPrimary}
          onPress={onOpenScan}
        />
        <ActionTile
          title="Urdu Voice"
          urduSubtitle="آواز سے خرچہ درج"
          icon="mic-outline"
          badge="Live NLP"
          color="#7C3AED"
          onPress={onOpenVoice}
        />
      </View>

      <View style={[styles.actionsGrid, { marginTop: SPACING.sm }]}>
        <ActionTile
          title="Smart Grocery"
          urduSubtitle="راشن کا بجٹ پلانر"
          icon="cart-outline"
          badge="Budget AI"
          color="#059669"
          onPress={onOpenGrocery}
        />
        <ActionTile
          title="Add Kharcha"
          urduSubtitle="نیا خرچہ درج کریں"
          icon="add-circle-outline"
          color={COLORS.brandPrimaryDark}
          onPress={onOpenAddExpense}
        />
      </View>

      {/* 3. AI Proactive Alert Banner */}
      {topInsight && (
        <TouchableOpacity
          style={[styles.insightBanner, SHADOWS.subtle]}
          onPress={onOpenInsights}
          activeOpacity={0.8}
        >
          <View style={styles.insightIconBox}>
            <Ionicons name="sparkles" size={18} color={COLORS.brandAccentGold} />
          </View>
          <View style={styles.insightContent}>
            <View style={styles.insightHeaderRow}>
              <Text style={styles.insightKicker}>AI AGENT NOTICE</Text>
              <Text style={styles.insightUrduLabel}>اہم اطلاع</Text>
            </View>
            <Text style={styles.insightTitle}>{topInsight.title}</Text>
            <Text style={styles.insightSnippet} numberOfLines={2}>
              {topInsight.description}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
        </TouchableOpacity>
      )}

      {/* 4. Recent Transactions Section */}
      <View style={styles.sectionHeaderBetween}>
        <View>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          <Text style={styles.sectionUrdu}>حالیہ اخراجات</Text>
        </View>
        <TouchableOpacity onPress={onOpenTransactions} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>View All ({transactions.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.transactionsList}>
        {transactions.slice(0, 5).map((tx) => (
          <TransactionRow key={tx.id} transaction={tx} />
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  sectionUrdu: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  seeAllText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.brandPrimary,
  },
  actionsGrid: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.base,
    gap: SPACING.sm,
  },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    marginHorizontal: SPACING.base,
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  insightIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  insightContent: {
    flex: 1,
    paddingRight: SPACING.xs,
  },
  insightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  insightKicker: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandAccentGold,
    letterSpacing: 0.5,
  },
  insightUrduLabel: {
    fontSize: 10,
    color: COLORS.brandAccentGold,
  },
  insightTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  insightSnippet: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  transactionsList: {
    paddingHorizontal: SPACING.base,
  },
});
