import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TransactionRow } from '../components/TransactionRow';
import { CategoryPills } from '../components/CategoryPills';
import { ApiError } from '../services/apiClient';
import { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedNumber, FadeIn, Skeleton } from '../motion';
import { Dialog, EmptyState, ErrorBanner, GradientButton, IconBadge, TextField } from '../ui';
import { friendlyDate, money, parseDate, startOfDay } from '../utils/format';

interface TransactionsScreenProps {
  transactions: Transaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenAddExpense: () => void;
  onEditExpense: (transaction: Transaction) => void;
  onDeleteExpense: (transaction: Transaction) => Promise<void>;
  deletingExpenseId: string | null;
}

export const TransactionsScreen: React.FC<TransactionsScreenProps> = ({
  transactions,
  loading,
  error,
  onRetry,
  onOpenAddExpense,
  onEditExpense,
  onDeleteExpense,
  deletingExpenseId,
}) => {
  const { colors, gradients } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteInProgress, setDeleteInProgress] = useState(false);

  const confirmDelete = async () => {
    if (!pendingDelete || deleteInProgress) return;
    setDeleteInProgress(true);
    setDeleteError(null);
    try {
      await onDeleteExpense(pendingDelete);
      setPendingDelete(null);
    } catch (caught) {
      setDeleteError(
        caught instanceof ApiError
          ? `${caught.message} The expense remains in your list.`
          : 'Could not delete this expense. It remains in your list. Please try again.',
      );
    } finally {
      setDeleteInProgress(false);
    }
  };

  const query = searchQuery.toLowerCase();
  const filtered = transactions.filter((tx) => {
    const matchesCategory = selectedCategory === 'all' || tx.category === selectedCategory;
    const matchesSearch =
      tx.title.toLowerCase().includes(query) ||
      (tx.merchant && tx.merchant.toLowerCase().includes(query)) ||
      (tx.notes && tx.notes.toLowerCase().includes(query));
    return matchesCategory && matchesSearch;
  });
  const totalFilteredAmount = filtered.reduce((sum, tx) => sum + tx.amount, 0);

  const categoryTotals: Record<string, number> = {};
  transactions.forEach((tx) => {
    categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
  });

  // Group by day for "Aaj / Kal / 28 Nov" headers.
  const groups = useMemo(() => {
    const map = new Map<string, { label: string; total: number; items: Transaction[] }>();
    filtered.forEach((tx) => {
      const date = parseDate(tx.isoDate);
      const key = date ? String(startOfDay(date).getTime()) : tx.date;
      const existing = map.get(key) ?? { label: friendlyDate(tx.isoDate ?? tx.date), total: 0, items: [] };
      existing.total += tx.amount;
      existing.items.push(tx);
      map.set(key, existing);
    });
    return Array.from(map.values());
  }, [filtered]);

  const selectedMeta = selectedCategory === 'all' ? null : getCategoryMeta(selectedCategory);
  let rowIndex = 0;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRetry} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      {/* Summary banner */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.bannerShell, shadow('#000', 12, 0.22)]}>
          <LinearGradient
            colors={gradients.hero}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.banner, { borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }]}
          >
            <View style={styles.bannerOrb} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerLabel}>{selectedMeta ? selectedMeta.label.toUpperCase() : 'ALL TRANSACTIONS'}</Text>
              {loading && transactions.length === 0 ? (
                <Skeleton height={32} width={150} color="rgba(255,255,255,0.25)" style={{ marginTop: 6 }} />
              ) : (
                <AnimatedNumber value={totalFilteredAmount} format={(v) => money(v)} style={[styles.bannerAmount, NUMERIC]} duration={700} />
              )}
              <Text style={styles.bannerSub}>
                {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
                {searchQuery ? ` · “${searchQuery}”` : ''}
              </Text>
            </View>
            <View style={styles.bannerIcon}><Ionicons name={selectedMeta?.icon ?? 'receipt-outline'} size={22} color="#FFFFFF" /></View>
          </LinearGradient>
        </View>
      </FadeIn>

      <FadeIn delay={80} style={[styles.hPad, { marginTop: SPACING.base }]}>
        <TextField
          icon="search"
          placeholder="Search merchant or expense"
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          containerStyle={{ marginBottom: SPACING.sm }}
        />
      </FadeIn>

      <FadeIn delay={120}>
        <CategoryPills selectedCategory={selectedCategory} onSelectCategory={setSelectedCategory} categoriesWithTotals={categoryTotals} />
      </FadeIn>

      <View style={[styles.hPad, { marginTop: SPACING.base }]}>
        {loading && transactions.length === 0 ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} height={70} radius={RADIUS.lg} color={colors.surface} style={{ marginBottom: SPACING.sm }} />)
        ) : error ? (
          <ErrorBanner message={error} onRetry={onRetry} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={transactions.length === 0 ? 'wallet' : 'search'}
            gradient={transactions.length === 0 ? gradients.mint : gradients.sky}
            title={transactions.length === 0 ? 'No transactions yet' : 'No matching transactions'}
            message={transactions.length === 0 ? 'Add an expense manually, by voice, or by scanning a receipt.' : 'Try a different category or search term.'}
            actionLabel={transactions.length === 0 ? 'Add expense' : undefined}
            onAction={transactions.length === 0 ? onOpenAddExpense : undefined}
          />
        ) : (
          groups.map((group) => (
            <View key={group.label} style={styles.group}>
              <View style={styles.groupHeader}>
                <Text style={[styles.groupLabel, { color: colors.text }]}>{group.label}</Text>
                <View style={[styles.groupLine, { backgroundColor: colors.border }]} />
                <Text style={[styles.groupTotal, NUMERIC, { color: colors.textTertiary }]}>{money(group.total)}</Text>
              </View>
              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  index={rowIndex++}
                  transaction={tx}
                  onEdit={onEditExpense}
                  onDelete={(transaction) => {
                    setDeleteError(null);
                    setPendingDelete(transaction);
                  }}
                  deleting={deletingExpenseId === tx.id}
                />
              ))}
            </View>
          ))
        )}
        {filtered.length > 0 && (
          <Text style={[styles.hint, { color: colors.textTertiary }]}>
            Tap a transaction to edit it
          </Text>
        )}
      </View>

      <Dialog
        visible={pendingDelete !== null}
        onClose={() => {
          if (!deleteInProgress) setPendingDelete(null);
        }}
        icon={<IconBadge icon="trash" gradient={gradients.coral} size={56} />}
        title="Delete this expense?"
        message={pendingDelete ? `“${pendingDelete.title}” · ${money(pendingDelete.amount, 2)}\nThis cannot be undone.` : undefined}
        actions={
          <>
            <GradientButton label="Cancel" variant="outline" onPress={() => setPendingDelete(null)} disabled={deleteInProgress} style={{ flex: 1 }} />
            <GradientButton label="Delete" icon="trash" gradient={gradients.coral} onPress={() => void confirmDelete()} loading={deleteInProgress} style={{ flex: 1 }} />
          </>
        }
      >
        {deleteError ? (
          <Text accessibilityRole="alert" style={[styles.deleteError, { color: colors.coral }]}>
            {deleteError}
          </Text>
        ) : null}
      </Dialog>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: { marginHorizontal: SPACING.lg },
  bannerShell: {
    borderRadius: RADIUS.xl,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  bannerOrb: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -50,
    top: -70,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  bannerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: 1,
  },
  bannerAmount: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: -0.8,
    marginTop: 4,
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 2,
  },
  group: { marginBottom: SPACING.sm },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.black,
  },
  groupLine: { flex: 1, height: 1 },
  groupTotal: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  hint: {
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: SPACING.sm,
  },
  deleteError: {
    marginTop: SPACING.md,
    fontSize: 12.5,
    textAlign: 'center',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
});
