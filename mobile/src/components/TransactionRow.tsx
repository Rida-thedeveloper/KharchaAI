import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Transaction } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { NUMERIC, RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { FadeIn, PressableScale, stagger } from '../motion';
import { IconBadge } from '../ui';
import { friendlyDate, money, pick, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

interface TransactionRowProps {
  transaction: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  deleting?: boolean;
  index?: number;
  language?: AppLanguage;
}

const SOURCE_ICON: Record<Transaction['source'], keyof typeof Ionicons.glyphMap> = {
  voice: 'mic',
  receipt: 'scan',
  bill: 'document-text',
  manual: 'create',
};

export const TransactionRow: React.FC<TransactionRowProps> = ({ transaction, onEdit, onDelete, deleting = false, index = 0, language = 'roman_urdu' }) => {
  const { colors } = useTheme();
  const meta = getCategoryMeta(transaction.category);
  const dateLabel = friendlyDate(transaction.isoDate ?? transaction.date, language);
  const categoryLabel = pick(language, meta.roman, meta.label, meta.urdu);

  return (
    <FadeIn delay={stagger(index, 40, 45, 8)} from="up" distance={14}>
      <PressableScale
        onPress={onEdit ? () => onEdit(transaction) : undefined}
        disabled={!onEdit}
        dimWhenDisabled={false}
        scaleTo={0.98}
        accessibilityLabel={`${transaction.title}, ${money(transaction.amount)}`}
        style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <View>
          <IconBadge icon={meta.icon} gradient={meta.gradient} size={46} />
          <View style={[styles.sourceBadge, { backgroundColor: colors.surfaceRaised, borderColor: colors.surface }]}>
            <Ionicons name={SOURCE_ICON[transaction.source] ?? 'create'} size={9} color={colors.textSecondary} />
          </View>
        </View>

        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {transaction.title}
          </Text>
          <View style={styles.metaRow}>
            <Text style={[styles.meta, { color: meta.color }]} numberOfLines={1}>
              {categoryLabel}
            </Text>
            <View style={[styles.dot, { backgroundColor: colors.textTertiary }]} />
            <Text style={[styles.meta, { color: colors.textTertiary }]} numberOfLines={1}>
              {transaction.merchant ? `${transaction.merchant} · ${dateLabel}` : dateLabel}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          <Text style={[styles.amount, NUMERIC, { color: colors.text }]} numberOfLines={1}>
            −{money(transaction.amount)}
          </Text>
          {onDelete ? (
            <PressableScale
              onPress={() => onDelete(transaction)}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${transaction.title}`}
              hitSlop={8}
              style={[styles.delete, { backgroundColor: colors.coralSoft }]}
            >
              {deleting ? <ActivityIndicator size="small" color={colors.coral} /> : <Ionicons name="trash" size={13} color={colors.coral} />}
            </PressableScale>
          ) : null}
        </View>
      </PressableScale>
    </FadeIn>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  sourceBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 14.5,
    fontFamily: FONT.heavy,
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  meta: {
    fontSize: 11.5,
    fontFamily: FONT.semibold,
    flexShrink: 1,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
  },
  right: {
    alignItems: 'flex-end',
    gap: 6,
  },
  amount: {
    fontSize: 14.5,
    fontFamily: FONT.black,
  },
  delete: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
