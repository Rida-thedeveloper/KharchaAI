import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Expense, ExpenseCategory, ExpenseItem, ExpenseSource, ExpenseUpdate, PaymentMethod } from '../types/api';
import { ApiError } from '../services/apiClient';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { PressableScale, hapticError, useShake } from '../motion';
import { Chip, GradientButton, IconBadge, Sheet, TextField } from '../ui';
import { FONT } from '../theme/fonts';
import { pick, type AppLanguage } from '../utils/format';

interface EditExpenseModalProps {
  expense: Expense | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: ExpenseUpdate) => Promise<void>;
  language?: AppLanguage;
}

const categories: ExpenseCategory[] = ['Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport', 'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other'];
const paymentMethods: PaymentMethod[] = ['Cash', 'JazzCash', 'Easypaisa', 'Bank Transfer', 'Card', 'Other'];
const sources: ExpenseSource[] = ['manual', 'receipt', 'voice'];

export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({ expense, saving, onClose, onSave, language = 'roman_urdu' }) => {
  const { colors } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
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
  const { shake, style: shakeStyle } = useShake();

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

  const fail = (message: string) => {
    setError(message);
    hapticError();
    shake();
  };

  const submit = async () => {
    const parsedAmount = Number(amount.replace(/,/g, '').trim());
    if (!title.trim()) { fail('Enter an expense title.'); return; }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) { fail('Enter an amount greater than zero.'); return; }
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) { fail('Enter a valid date in YYYY-MM-DD format.'); return; }
    const cleanItems = items.map((item) => ({ ...item, name: item.name.trim(), unit: item.unit.trim() || 'item' }));
    if (cleanItems.some((item) => !item.name || !Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.price) || item.price < 0)) {
      fail('Check each item name, quantity, and price.'); return;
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
      fail(saveError instanceof ApiError ? saveError.message : 'Could not update this expense. Please try again.');
    }
  };

  const meta = getCategoryMeta(category);

  return (
    <Sheet
      visible={expense !== null}
      onClose={onClose}
      dismissable={!saving}
      title={L('Kharcha Edit Karein', 'Edit Expense', 'خرچے میں ترمیم کریں')}
      subtitle={expense ? `${L('Zariya:', 'Source:', 'ذریعہ:')} ${expense.source}` : undefined}
      icon={<IconBadge icon={meta.icon} gradient={meta.gradient} size={42} />}
      footer={
        <Animated.View style={shakeStyle}>
          <GradientButton label={L('Tabdeeli Save Karein', 'Save changes', 'تبدیلیاں محفوظ کریں')} icon="checkmark-circle" onPress={() => void submit()} loading={saving} size="lg" />
        </Animated.View>
      }
    >
      <TextField label={L('Naam / Tafseel', 'Title', 'تفصیل')} icon="pricetag" value={title} onChangeText={setTitle} editable={!saving} />
      <View style={styles.row}>
        <TextField label={L('Raqam', 'Amount', 'رقم')} prefix="Rs" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!saving} containerStyle={styles.flex} />
        <TextField label={L('Tareekh', 'Date', 'تاریخ')} icon="calendar" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" editable={!saving} containerStyle={styles.flex} />
      </View>
      <TextField label={L('Dukan / Merchant', 'Merchant', 'دکان / ادارہ')} icon="storefront" value={merchant} onChangeText={setMerchant} editable={!saving} />
      <TextField label={L('Notes', 'Notes', 'نوٹس')} icon="chatbubble-ellipses" value={notes} onChangeText={setNotes} editable={!saving} multiline />

      <ChoiceGroup label={L('Category', 'Category', 'زمرہ')} values={categories} selected={category} onSelect={setCategory} disabled={saving} colorFor={(value) => getCategoryMeta(value).color} labelFor={(v) => { const m = getCategoryMeta(v); return L(m.roman, m.label, m.urdu); }} />
      <ChoiceGroup label={L('Adaigi ka tareeqa', 'Payment method', 'ادائیگی کا طریقہ')} values={paymentMethods} selected={paymentMethod} onSelect={setPaymentMethod} disabled={saving} />
      <ChoiceGroup label={L('Zariya', 'Source', 'ذریعہ')} values={sources} selected={source} onSelect={setSource} disabled={saving} />

      <View style={styles.itemsHeader}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{L('Ashya', 'Items', 'اشیاء')} ({items.length})</Text>
        <PressableScale
          disabled={saving}
          onPress={() => setItems((current) => [...current, { name: '', quantity: 1, unit: 'item', price: 0, price_paisa: null }])}
          style={[styles.addItem, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons name="add" size={14} color={colors.primaryText} />
          <Text style={[styles.addItemText, { color: colors.primaryText }]}>{L('Item add karein', 'Add item', 'شامل کریں')}</Text>
        </PressableScale>
      </View>
      {items.map((item, index) => (
        <View key={`${index}`} style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.itemTop}>
            <Text style={[styles.itemIndex, { color: colors.textTertiary }]}>#{index + 1}</Text>
            <PressableScale disabled={saving} onPress={() => setItems((current) => current.filter((_, i) => i !== index))} hitSlop={8}>
              <Ionicons name="trash" size={15} color={colors.coral} />
            </PressableScale>
          </View>
          <TextField placeholder="Item name" value={item.name} onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, name: value } : entry))} editable={!saving} />
          <View style={styles.row}>
            <TextField label="Qty" value={String(item.quantity)} keyboardType="decimal-pad" onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, quantity: Number(value) } : entry))} editable={!saving} containerStyle={styles.flex} />
            <TextField label="Unit" value={item.unit} onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, unit: value } : entry))} editable={!saving} containerStyle={styles.flex} />
            <TextField label="Price" value={String(item.price)} keyboardType="decimal-pad" onChangeText={(value) => setItems((current) => current.map((entry, i) => i === index ? { ...entry, price: Number(value), price_paisa: null } : entry))} editable={!saving} containerStyle={styles.flex} />
          </View>
        </View>
      ))}

      {error && (
        <View accessibilityRole="alert" style={[styles.error, { backgroundColor: colors.coralSoft }]}>
          <Ionicons name="alert-circle" size={16} color={colors.coral} />
          <Text style={[styles.errorText, { color: colors.coral }]}>{error}</Text>
        </View>
      )}
    </Sheet>
  );
};

function ChoiceGroup<T extends string>({
  label,
  values,
  selected,
  onSelect,
  disabled,
  colorFor,
  labelFor,
}: {
  label: string;
  values: T[];
  selected: T;
  onSelect: (value: T) => void;
  disabled: boolean;
  colorFor?: (value: T) => string;
  labelFor?: (value: T) => string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.choices}>
        {values.map((value) => (
          <Chip key={value} label={labelFor ? labelFor(value) : value} selected={selected === value} disabled={disabled} color={colorFor?.(value)} onPress={() => onSelect(value)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: SPACING.sm },
  group: { marginBottom: SPACING.base },
  label: {
    fontSize: 12,
    fontFamily: FONT.bold,
    marginBottom: 8,
    marginLeft: 4,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  addItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  addItemText: { fontSize: 12, fontFamily: FONT.heavy },
  itemCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    paddingBottom: 0,
    marginBottom: SPACING.sm,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  itemIndex: { fontSize: 11, fontFamily: FONT.heavy },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  errorText: { flex: 1, fontSize: 12.5, fontFamily: FONT.semibold },
});
