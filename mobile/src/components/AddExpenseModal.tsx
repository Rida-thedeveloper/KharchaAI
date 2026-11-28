import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';
import { ExpenseCategory, Transaction } from '../types';

interface AddExpenseModalProps {
  visible: boolean;
  onClose: () => void;
  onAddTransaction: (tx: Partial<Transaction>) => void;
}

const CATEGORY_OPTIONS: { id: ExpenseCategory; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'groceries', label: 'Groceries', icon: 'basket-outline' },
  { id: 'electricity', label: 'Electricity', icon: 'flash-outline' },
  { id: 'gas', label: 'Sui Gas', icon: 'flame-outline' },
  { id: 'transport', label: 'Fuel/Petrol', icon: 'car-outline' },
  { id: 'healthcare', label: 'Medical', icon: 'medkit-outline' },
  { id: 'education', label: 'School', icon: 'school-outline' },
  { id: 'other', label: 'Other', icon: 'ellipsis-horizontal-outline' },
];

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  visible,
  onClose,
  onAddTransaction,
}) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('groceries');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    const numAmount = parseFloat(amount.replace(/[^0-9]/g, ''));
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0) {
      return;
    }

    onAddTransaction({
      title: title.trim(),
      amount: numAmount,
      category,
      merchant: merchant.trim() || undefined,
      notes: notes.trim() || undefined,
      source: 'manual',
      date: 'Today',
    });

    setTitle('');
    setAmount('');
    setMerchant('');
    setNotes('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, SHADOWS.floating]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Naya Kharcha (نیا خرچہ)</Text>
              <Text style={styles.subtitle}>Log manual household transaction</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Amount Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Amount (PKR روپے)</Text>
              <View style={styles.amountInputWrapper}>
                <Text style={styles.pkrPrefix}>Rs.</Text>
                <TextInput
                  style={styles.amountInput}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
            </View>

            {/* Title Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Expense Title / Item</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Atta 10kg, Naan, Vegetable market"
                placeholderTextColor={COLORS.textTertiary}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            {/* Category Select */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Category</Text>
              <View style={styles.categoryWrap}>
                {CATEGORY_OPTIONS.map((cat) => {
                  const isSelected = category === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.catOption,
                        isSelected ? styles.catOptionActive : styles.catOptionInactive,
                      ]}
                      onPress={() => setCategory(cat.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={15}
                        color={isSelected ? COLORS.textInverse : COLORS.textSecondary}
                      />
                      <Text
                        style={[
                          styles.catText,
                          isSelected ? styles.catTextActive : styles.catTextInactive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Merchant Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Merchant / Store Name (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Madina Store, Shell, K-Electric"
                placeholderTextColor={COLORS.textTertiary}
                value={merchant}
                onChangeText={setMerchant}
              />
            </View>

            {/* Notes Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Notes / Urdu Details</Text>
              <TextInput
                style={[styles.textInput, styles.notesInput]}
                placeholder="Any special remarks or receipt details..."
                placeholderTextColor={COLORS.textTertiary}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Submit button */}
            <TouchableOpacity
              style={[
                styles.saveButton,
                (!title.trim() || !amount.trim()) && styles.saveButtonDisabled,
              ]}
              onPress={handleSubmit}
              activeOpacity={0.8}
              disabled={!title.trim() || !amount.trim()}
            >
              <Ionicons name="checkmark" size={18} color={COLORS.textInverse} />
              <Text style={styles.saveButtonText}>Record Expense (خرچہ درج کریں)</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surfaceCard,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.base,
    maxHeight: '88%',
    paddingBottom: Platform.OS === 'android' ? SPACING.xl : SPACING.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.base,
  },
  title: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputGroup: {
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: SPACING.md,
  },
  pkrPrefix: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.brandPrimary,
    marginRight: SPACING.xs,
  },
  amountInput: {
    flex: 1,
    fontSize: TYPOGRAPHY.fontSizes.title1,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    paddingVertical: Platform.OS === 'android' ? 8 : 12,
  },
  textInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: Platform.OS === 'android' ? 10 : 12,
    fontSize: TYPOGRAPHY.fontSizes.body,
    color: COLORS.textPrimary,
  },
  notesInput: {
    height: 64,
    textAlignVertical: 'top',
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    gap: 4,
  },
  catOptionActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary,
  },
  catOptionInactive: {
    backgroundColor: COLORS.surfaceCard,
    borderColor: COLORS.surfaceBorder,
  },
  catText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  catTextActive: {
    color: COLORS.textInverse,
  },
  catTextInactive: {
    color: COLORS.textSecondary,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brandPrimary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
    marginBottom: SPACING.base,
    gap: SPACING.xs,
  },
  saveButtonDisabled: {
    backgroundColor: COLORS.textTertiary,
  },
  saveButtonText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});
