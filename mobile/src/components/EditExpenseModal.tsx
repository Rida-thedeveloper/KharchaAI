import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Expense, ExpenseCategory, ExpenseItem, ExpenseSource, ExpenseUpdate, PaymentMethod } from '../types/api';
import { ApiError } from '../services/apiClient';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';

interface EditExpenseModalProps {
  expense: Expense | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: ExpenseUpdate) => Promise<void>;
}

const categories: ExpenseCategory[] = ['Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport', 'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other'];
const paymentMethods: PaymentMethod[] = ['Cash', 'JazzCash', 'Easypaisa', 'Bank Transfer', 'Card', 'Other'];
const sources: ExpenseSource[] = ['manual', 'receipt', 'voice'];

export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({ expense, saving, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Other');
  const [merchant, setMerchant] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [date, setDate] = useState('');
  const [source, setSource] = useState<ExpenseSource>('manual');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!expense) return;
    setTitle(expense.title);
    setAmount(Number(expense.amount).toFixed(2));
    setCategory(expense.category);
    setMerchant(expense.merchant ?? '');
    setPaymentMethod(expense.payment_method);
    setDate(expense.expense_date.slice(0, 10));
    setSource(expense.source);
    setNotes(expense.notes ?? '');
    setItems(expense.items.map((item) => ({ ...item })));
    setError(null);
  }, [expense]);

  const submit = async () => {
    const parsedAmount = Number(amount.replace(/,/g, '').trim());
    if (!title.trim()) { setError('Enter an expense title.'); return; }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) { setError('Enter an amount greater than zero.'); return; }
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) { setError('Enter a valid date in YYYY-MM-DD format.'); return; }
    const cleanItems = items.map((item) => ({ ...item, name: item.name.trim(), unit: item.unit.trim() || 'item' }));
    if (cleanItems.some((item) => !item.name || !Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.price) || item.price < 0)) {
      setError('Check each item name, quantity, and price.'); return;
    }
    setError(null);
    try {
      await onSave({
        title: title.trim(), amount: parsedAmount, category,
        merchant: merchant.trim() || null, payment_method: paymentMethod,
        expense_date: parsedDate.toISOString(), source,
        notes: notes.trim() || null, items: cleanItems,
      });
    } catch (saveError) {
      setError(saveError instanceof ApiError ? saveError.message : 'Could not update this expense. Please try again.');
    }
  };

  return (
    <Modal visible={expense !== null} animationType="slide" transparent onRequestClose={saving ? undefined : onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.heading}>Edit Expense</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close edit expense" disabled={saving} onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.charcoal} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <Field label="Title" value={title} onChangeText={setTitle} editable={!saving} />
            <Field label="Amount (Rs.)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!saving} />
            <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} editable={!saving} />
            <Field label="Merchant" value={merchant} onChangeText={setMerchant} editable={!saving} />
            <Field label="Notes" value={notes} onChangeText={setNotes} editable={!saving} multiline />
            <ChoiceGroup label="Category" values={categories} selected={category} onSelect={setCategory} disabled={saving} />
            <ChoiceGroup label="Payment method" values={paymentMethods} selected={paymentMethod} onSelect={setPaymentMethod} disabled={saving} />
            <ChoiceGroup label="Source" values={sources} selected={source} onSelect={setSource} disabled={saving} />
            <View style={styles.itemsHeader}>
              <Text style={styles.label}>Items</Text>
              <TouchableOpacity disabled={saving} onPress={() => setItems((current) => [...current, { name: '', quantity: 1, unit: 'item', price: 0, price_paisa: null }])}>
                <Text style={styles.addItem}>+ Add item</Text>
              </TouchableOpacity>
            </View>
            {items.map((item, index) => (
              <View key={`${index}`} style={styles.itemCard}>
                <Field label={`Item ${index + 1}`} value={item.name} onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, name: value } : entry))} editable={!saving} />
                <View style={styles.itemRow}>
                  <Field label="Quantity" value={String(item.quantity)} keyboardType="decimal-pad" onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, quantity: Number(value) } : entry))} editable={!saving} />
                  <Field label="Unit" value={item.unit} onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, unit: value } : entry))} editable={!saving} />
                  <Field label="Price (Rs.)" value={String(item.price)} keyboardType="decimal-pad" onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, price: Number(value), price_paisa: null } : entry))} editable={!saving} />
                </View>
                <TouchableOpacity disabled={saving} onPress={() => setItems((current) => current.filter((_, i) => i !== index))}>
                  <Text style={styles.removeItem}>Remove item</Text>
                </TouchableOpacity>
              </View>
            ))}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <TouchableOpacity style={[styles.saveButton, saving && styles.disabled]} onPress={() => void submit()} disabled={saving} accessibilityRole="button">
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save changes</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, ...inputProps } = props;
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...inputProps} style={[styles.input, inputProps.multiline && styles.multiline]} /></View>;
}

function ChoiceGroup<T extends string>({ label, values, selected, onSelect, disabled }: { label: string; values: T[]; selected: T; onSelect: (value: T) => void; disabled: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><View style={styles.choices}>{values.map((value) => <TouchableOpacity key={value} disabled={disabled} onPress={() => onSelect(value)} style={[styles.choice, selected === value && styles.choiceSelected]}><Text style={[styles.choiceText, selected === value && styles.choiceTextSelected]}>{value}</Text></TouchableOpacity>)}</View></View>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12, 24, 48, 0.45)' },
  sheet: { maxHeight: '92%', backgroundColor: COLORS.background, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg, padding: SPACING.base },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: SPACING.sm },
  heading: { fontSize: 20, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.deepNavy },
  form: { paddingBottom: SPACING.xl, gap: SPACING.sm },
  field: { gap: 5, marginBottom: SPACING.xs },
  label: { fontSize: 12, color: COLORS.charcoalMuted, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  input: { minHeight: 42, borderWidth: 1, borderColor: COLORS.surfaceBorder, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceCard, paddingHorizontal: 11, color: COLORS.charcoal },
  multiline: { minHeight: 72, textAlignVertical: 'top', paddingTop: 9 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: COLORS.surfaceBorder, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceCard },
  choiceSelected: { backgroundColor: COLORS.royalBlue, borderColor: COLORS.royalBlue },
  choiceText: { fontSize: 12, color: COLORS.charcoal },
  choiceTextSelected: { color: '#FFFFFF' },
  itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addItem: { color: COLORS.royalBlue, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  itemCard: { padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.surfaceBorder, borderRadius: RADIUS.md, gap: SPACING.xs },
  itemRow: { flexDirection: 'row', gap: SPACING.xs },
  removeItem: { color: COLORS.danger, fontSize: 12, textAlign: 'right' },
  error: { color: COLORS.danger, fontSize: 13 },
  saveButton: { backgroundColor: COLORS.royalBlue, borderRadius: RADIUS.full, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.sm },
  saveText: { color: '#FFFFFF', fontWeight: TYPOGRAPHY.fontWeights.bold },
  disabled: { opacity: 0.65 },
});
