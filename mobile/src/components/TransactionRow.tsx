import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

interface TransactionRowProps {
  transaction: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  deleting?: boolean;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  onEdit,
  onDelete,
  deleting = false,
}) => {
  const getCategoryIcon = (category: string): keyof typeof Ionicons.glyphMap => {
    switch (category) {
      case 'groceries':
        return 'cart-outline';
      case 'electricity':
        return 'flash-outline';
      case 'gas':
        return 'flame-outline';
      case 'water':
        return 'water-outline';
      case 'transport':
        return 'car-outline';
      case 'healthcare':
        return 'medkit-outline';
      case 'education':
        return 'school-outline';
      default:
        return 'receipt-outline';
    }
  };

  const getCategoryName = (category: string): string => {
    switch (category) {
      case 'groceries':
        return 'Groceries';
      case 'electricity':
        return 'Electricity';
      case 'gas':
        return 'Sui Gas';
      case 'water':
        return 'Water Bill';
      case 'transport':
        return 'Fuel & Transport';
      case 'healthcare':
        return 'Healthcare';
      case 'education':
        return 'Education';
      default:
        return 'Expense';
    }
  };

  return (
    <View style={[styles.rowCard, SHADOWS.subtle]}>
      <View style={styles.iconCircle}>
        <Ionicons
          name={getCategoryIcon(transaction.category)}
          size={18}
          color={COLORS.royalBlue}
        />
      </View>

      <View style={styles.contentCol}>
        <View style={styles.topRow}>
          <Text style={styles.titleText} numberOfLines={1}>
            {transaction.title}
          </Text>
          {transaction.isUnusual && (
            <View style={styles.alertPill}>
              <Text style={styles.alertPillText}>+18% Spike</Text>
            </View>
          )}
        </View>

        <Text style={styles.subText} numberOfLines={1}>
          {getCategoryName(transaction.category)} • {transaction.date}
        </Text>
      </View>

      <View style={styles.amountCol}>
        <Text style={styles.amountText}>
          - Rs. {transaction.amount.toLocaleString()}
        </Text>
      </View>
      <View style={styles.actions}>
        {onEdit && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit ${transaction.title}`} style={styles.actionButton} onPress={() => onEdit(transaction)}>
          <Ionicons name="create-outline" size={18} color={COLORS.royalBlue} />
        </TouchableOpacity>}
        {onDelete && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Delete ${transaction.title}`} style={styles.actionButton} onPress={() => onDelete(transaction)} disabled={deleting}>
          {deleting ? <ActivityIndicator size="small" color={COLORS.danger} /> : <Ionicons name="trash-outline" size={17} color={COLORS.danger} />}
        </TouchableOpacity>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.iceBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  contentCol: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleText: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
    flexShrink: 1,
  },
  alertPill: {
    backgroundColor: COLORS.dangerLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  alertPillText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.danger,
  },
  subText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  actions: { flexDirection: 'row', marginLeft: SPACING.xs },
  actionButton: { minWidth: 32, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  amountText: {
    fontSize: TYPOGRAPHY.fontSizes.callout + 1,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
});
