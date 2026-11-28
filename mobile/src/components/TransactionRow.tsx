import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Transaction } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

interface TransactionRowProps {
  transaction: Transaction;
  onPress?: (tx: Transaction) => void;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  onPress,
}) => {
  const getCategoryIcon = (category: string): keyof typeof Ionicons.glyphMap => {
    switch (category) {
      case 'groceries':
        return 'basket-outline';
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

  const getCategoryColor = (category: string): string => {
    switch (category) {
      case 'groceries':
        return COLORS.categoryGrocery;
      case 'electricity':
        return COLORS.categoryElectricity;
      case 'gas':
        return COLORS.categoryGas;
      case 'water':
        return COLORS.categoryWater;
      case 'transport':
        return COLORS.categoryTransport;
      case 'healthcare':
        return COLORS.categoryHealth;
      case 'education':
        return COLORS.categoryEducation;
      default:
        return COLORS.categoryOther;
    }
  };

  const getSourceBadge = (source: string) => {
    switch (source) {
      case 'receipt':
        return { label: 'Receipt OCR', color: '#047857', bg: '#D1FAE5' };
      case 'voice':
        return { label: 'Urdu Voice', color: '#7C3AED', bg: '#EDE9FE' };
      case 'bill':
        return { label: 'Utility Bill', color: '#B45309', bg: '#FEF3C7' };
      default:
        return { label: 'Manual', color: '#475569', bg: '#F1F5F9' };
    }
  };

  const catColor = getCategoryColor(transaction.category);
  const sourceInfo = getSourceBadge(transaction.source);

  return (
    <TouchableOpacity
      style={[styles.rowContainer, SHADOWS.subtle]}
      onPress={() => onPress && onPress(transaction)}
      activeOpacity={0.75}
    >
      <View style={[styles.iconBox, { backgroundColor: `${catColor}14` }]}>
        <Ionicons name={getCategoryIcon(transaction.category)} size={20} color={catColor} />
      </View>

      <View style={styles.infoCol}>
        <View style={styles.titleRow}>
          <Text style={styles.titleText} numberOfLines={1}>
            {transaction.title}
          </Text>
          {transaction.isUnusual && (
            <View style={styles.spikeBadge}>
              <Text style={styles.spikeText}>+18% Spike</Text>
            </View>
          )}
        </View>

        <Text style={styles.metaText} numberOfLines={1}>
          {transaction.merchant || transaction.notes || transaction.category}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.dateText}>{transaction.date}</Text>
          <View style={[styles.sourceBadge, { backgroundColor: sourceInfo.bg }]}>
            <Text style={[styles.sourceText, { color: sourceInfo.color }]}>
              {sourceInfo.label}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.amountCol}>
        <Text style={styles.amountText}>-Rs. {transaction.amount.toLocaleString()}</Text>
        <Text style={styles.pkrSub}>PKR</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  infoCol: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleText: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  spikeBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  spikeText: {
    fontSize: 10,
    color: '#DC2626',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  metaText: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: 4,
  },
  dateText: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.textTertiary,
  },
  sourceBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  sourceText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.textPrimary,
  },
  pkrSub: {
    fontSize: 10,
    color: COLORS.textTertiary,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 1,
  },
});
