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

  const getSourceBadge = (source: string) => {
    switch (source) {
      case 'receipt':
        return { label: 'Receipt OCR', color: COLORS.royalBlue, bg: COLORS.iceBlue };
      case 'voice':
        return { label: 'Urdu Voice', color: COLORS.deepNavy, bg: COLORS.iceBlueSubtle };
      case 'bill':
        return { label: 'Utility Bill', color: '#1E3A8A', bg: '#EFF6FF' };
      default:
        return { label: 'Manual', color: COLORS.charcoalMuted, bg: COLORS.surfaceSubtle };
    }
  };

  const sourceInfo = getSourceBadge(transaction.source);

  return (
    <TouchableOpacity
      style={[styles.rowContainer, SHADOWS.subtle]}
      onPress={() => onPress && onPress(transaction)}
      activeOpacity={0.75}
    >
      <View style={styles.iconBox}>
        <Ionicons
          name={getCategoryIcon(transaction.category)}
          size={18}
          color={COLORS.royalBlue}
        />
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
        <Text style={styles.amountText}>- Rs. {transaction.amount.toLocaleString()}</Text>
        <Text style={styles.pkrSub}>DEBITED (PKR)</Text>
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
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.iceBlue,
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
    color: COLORS.charcoal,
    flexShrink: 1,
  },
  spikeBadge: {
    backgroundColor: COLORS.dangerLight,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  spikeText: {
    fontSize: 9.5,
    color: COLORS.danger,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  metaText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: 4,
  },
  dateText: {
    fontSize: TYPOGRAPHY.fontSizes.nano + 0.5,
    color: COLORS.charcoalLight,
  },
  sourceBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  sourceText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: TYPOGRAPHY.fontSizes.body + 1,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.charcoal,
  },
  pkrSub: {
    fontSize: 9,
    color: COLORS.charcoalLight,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 1,
    letterSpacing: 0.3,
  },
});
