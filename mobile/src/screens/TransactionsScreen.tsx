import React, { useMemo, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TransactionRow } from '../components/TransactionRow';
import { CategoryPills } from '../components/CategoryPills';
import { ApiError } from '../services/apiClient';
import { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedNumber, FadeIn, PressableScale, Skeleton } from '../motion';
import { Dialog, EmptyState, ErrorBanner, GradientButton, IconBadge, TextField } from '../ui';
import { friendlyDate, money, parseDate, pick, startOfDay, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

interface TransactionsScreenProps {
  transactions: Transaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenAddExpense: () => void;
  onEditExpense: (transaction: Transaction) => void;
  onDeleteExpense: (transaction: Transaction) => Promise<void>;
  deletingExpenseId: string | null;
  language?: AppLanguage;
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
  language = 'roman_urdu',
}) => {
  const { colors, gradients } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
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

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const header = 'Date,Title,Category,Amount (PKR),Merchant,Notes\n';
    const rows = filtered
      .map((tx) => {
        const date = tx.isoDate ? tx.isoDate.split('T')[0] : tx.date;
        const title = `"${(tx.title || '').replace(/"/g, '""')}"`;
        const category = `"${(tx.category || '').replace(/"/g, '""')}"`;
        const amount = tx.amount;
        const merchant = `"${(tx.merchant || '').replace(/"/g, '""')}"`;
        const notes = `"${(tx.notes || '').replace(/"/g, '""')}"`;
        return `${date},${title},${category},${amount},${merchant},${notes}`;
      })
      .join('\n');
    const csvContent = header + rows;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `KharchaAI_Report_${new Date().toISOString().slice(0, 7)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const exportPDF = () => {
    if (filtered.length === 0) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const printWindow = window.open('', '_blank');
      if (!printWindow) return;
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>KharchaAI Monthly Expenses Report</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #111; }
            h1 { margin: 0; font-size: 24px; color: #6A45FF; }
            .meta { color: #666; margin: 6px 0 20px 0; font-size: 13px; }
            .summary { background: #f4f3fb; padding: 16px; border-radius: 8px; margin-bottom: 24px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
            th { text-align: left; padding: 8px 6px; border-bottom: 2px solid #ddd; background: #fafafa; }
            td { padding: 8px 6px; border-bottom: 1px solid #eee; }
            .amt { text-align: right; font-weight: bold; }
            .footer { margin-top: 30px; font-size: 11px; color: #888; text-align: center; }
          </style>
        </head>
        <body>
          <h1>KharchaAI · Mahana Expenses Report</h1>
          <div class="meta">Exported on: ${new Date().toLocaleDateString()} · Total Entries: ${filtered.length}</div>
          <div class="summary">
            <strong>Kul Kharcha (Total):</strong> Rs ${totalFilteredAmount.toLocaleString()}<br/>
            <strong>Category Filter:</strong> ${selectedCategory === 'all' ? 'Sab Categories' : selectedCategory}
          </div>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Title / Description</th>
                <th>Category</th>
                <th>Merchant</th>
                <th style="text-align: right;">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map(
                  (tx) => `
                <tr>
                  <td>${tx.isoDate ? tx.isoDate.split('T')[0] : tx.date}</td>
                  <td>${tx.title || '-'}</td>
                  <td>${tx.category || '-'}</td>
                  <td>${tx.merchant || '-'}</td>
                  <td class="amt">Rs ${tx.amount.toLocaleString()}</td>
                </tr>
              `,
                )
                .join('')}
            </tbody>
          </table>
          <div class="footer">v1.1.0 · DevFest Pakistan 2026</div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
        </html>
      `;
      printWindow.document.write(html);
      printWindow.document.close();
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
      const existing = map.get(key) ?? { label: friendlyDate(tx.isoDate ?? tx.date, language), total: 0, items: [] };
      existing.total += tx.amount;
      existing.items.push(tx);
      map.set(key, existing);
    });
    return Array.from(map.values());
  }, [filtered, language]);

  const selectedMeta = selectedCategory === 'all' ? null : getCategoryMeta(selectedCategory);
  let rowIndex = 0;

  return (
    <ScrollView
      style={{ flex: 1 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRetry} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      {/* Summary banner */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.bannerShell, shadow((selectedMeta?.gradient ?? gradients.hero)[0], 14, 0.35)]}>
          <LinearGradient
            colors={selectedMeta ? selectedMeta.gradient : gradients.hero}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.banner}
          >
            <View style={styles.bannerOrb} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerLabel}>
                {selectedMeta ? L(selectedMeta.roman, selectedMeta.label, selectedMeta.urdu).toUpperCase() : L('SAB KHARCHAY', 'ALL EXPENSES', 'تمام اخراجات')}
              </Text>
              {loading && transactions.length === 0 ? (
                <Skeleton height={32} width={150} color="rgba(255,255,255,0.25)" style={{ marginTop: 6 }} />
              ) : (
                <AnimatedNumber value={totalFilteredAmount} format={(v) => money(v)} style={[styles.bannerAmount, NUMERIC]} duration={700} />
              )}
              <Text style={styles.bannerSub}>
                {filtered.length} {filtered.length === 1 ? L('entry', 'entry', 'اندراج') : L('entries', 'entries', 'اندراجات')}
                {searchQuery ? ` · “${searchQuery}”` : ''}
              </Text>
            </View>
            <IconBadge icon={selectedMeta?.icon ?? 'receipt'} gradient={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0.12)']} size={52} />
          </LinearGradient>
        </View>
      </FadeIn>

      <FadeIn delay={80} style={[styles.hPad, { marginTop: SPACING.base }]}>
        <View style={styles.searchExportRow}>
          <View style={{ flex: 1 }}>
            <TextField
              icon="search"
              placeholder={L('Dukan ya kharcha dhoondein…', 'Search store or expense…', 'دکان یا خرچہ تلاش کریں…')}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              containerStyle={{ marginBottom: 0 }}
            />
          </View>
          <PressableScale
            onPress={exportCSV}
            style={[styles.exportBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            accessibilityLabel="Export CSV"
          >
            <Ionicons name="download-outline" size={14} color={colors.primaryText} />
            <Text style={[styles.exportBtnText, { color: colors.primaryText }]}>{L('CSV', 'CSV', 'سی ایس وی')}</Text>
          </PressableScale>
          <PressableScale
            onPress={exportPDF}
            style={[styles.exportBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            accessibilityLabel="Export PDF"
          >
            <Ionicons name="print-outline" size={14} color={colors.mint} />
            <Text style={[styles.exportBtnText, { color: colors.mint }]}>{L('PDF', 'PDF', 'پی ڈی ایف')}</Text>
          </PressableScale>
        </View>
      </FadeIn>

      <FadeIn delay={120}>
        <CategoryPills selectedCategory={selectedCategory} onSelectCategory={setSelectedCategory} categoriesWithTotals={categoryTotals} language={language} />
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
            title={transactions.length === 0 ? L('Khaata abhi khaali hai', 'No expenses yet', 'کھاتہ ابھی خالی ہے') : L('Kuch nahi mila', 'Nothing found', 'کچھ نہیں ملا')}
            message={transactions.length === 0 ? L('Pehla kharcha add karein ya mic dabakar bolein.', 'Add your first expense or tap the mic to speak.', 'پہلا خرچہ شامل کریں یا مائیک دبا کر بولیں۔') : L('Filter ya search badal kar dekhein.', 'Try changing your filter or search.', 'فلٹر یا تلاش تبدیل کر کے دیکھیں۔')}
            actionLabel={transactions.length === 0 ? L('Kharcha add karein', 'Add expense', 'خرچہ شامل کریں') : undefined}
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
                  language={language}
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
            <Ionicons name="hand-left" size={11} color={colors.textTertiary} /> {L('Edit karne ke liye kisi bhi kharchay par tap karein', 'Tap any expense to edit', 'ترمیم کے لیے کسی بھی خرچے پر دبائیں')}
          </Text>
        )}
      </View>

      <Dialog
        visible={pendingDelete !== null}
        onClose={() => {
          if (!deleteInProgress) setPendingDelete(null);
        }}
        icon={<IconBadge icon="trash" gradient={gradients.coral} size={56} />}
        title={L('Ye kharcha delete karein?', 'Delete this expense?', 'یہ خرچہ حذف کریں؟')}
        message={pendingDelete ? `“${pendingDelete.title}” · ${money(pendingDelete.amount, 2)}\n${L('Ye wapas nahi aa sakta.', 'This cannot be undone.', 'یہ واپس نہیں آ سکے گا۔')}` : undefined}
        actions={
          <>
            <GradientButton label={L('Rehne dein', 'Keep', 'رہنے دیں')} variant="outline" onPress={() => setPendingDelete(null)} disabled={deleteInProgress} style={{ flex: 1 }} />
            <GradientButton label={L('Delete karein', 'Delete', 'حذف کریں')} icon="trash" gradient={gradients.coral} onPress={() => void confirmDelete()} loading={deleteInProgress} style={{ flex: 1 }} />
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
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  bannerLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10.5,
    fontFamily: FONT.black,
    letterSpacing: 1,
  },
  bannerAmount: {
    color: '#FFFFFF',
    fontSize: 30,
    fontFamily: FONT.black,
    letterSpacing: -0.8,
    marginTop: 4,
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: FONT.semibold,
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
    fontFamily: FONT.black,
  },
  groupLine: { flex: 1, height: 1 },
  groupTotal: {
    fontSize: 12,
    fontFamily: FONT.bold,
  },
  hint: {
    textAlign: 'center',
    fontSize: 11.5,
    fontFamily: FONT.semibold,
    marginTop: SPACING.sm,
  },
  deleteError: {
    marginTop: SPACING.md,
    fontSize: 12.5,
    textAlign: 'center',
    fontFamily: FONT.semibold,
  },
  searchExportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    height: 48,
  },
  exportBtnText: {
    fontSize: 11.5,
    fontFamily: FONT.bold,
  },
});
