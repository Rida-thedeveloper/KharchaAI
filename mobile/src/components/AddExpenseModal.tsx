import React, { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { PressableScale, hapticError, useShake } from '../motion';
import { Chip, GradientButton, IconBadge, Sheet, TextField } from '../ui';
import { ExpenseCategory, Transaction } from '../types';
import { FONT } from '../theme/fonts';
import { pick, type AppLanguage } from '../utils/format';

interface AddExpenseModalProps {
  visible: boolean;
  onClose: () => void;
  onAddTransaction: (tx: Partial<Transaction>) => Promise<void>;
  saving: boolean;
  language?: AppLanguage;
}

const CATEGORY_OPTIONS: ExpenseCategory[] = ['groceries', 'electricity', 'gas', 'water', 'transport', 'healthcare', 'education', 'other'];
const QUICK_AMOUNTS = [100, 500, 1000, 5000];

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({ visible, onClose, onAddTransaction, saving, language = 'roman_urdu' }) => {
  const { colors, gradients } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('groceries');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { shake, style: shakeStyle } = useShake();

  const handleSubmit = async () => {
    if (saving) return;
    const numAmount = Number(amount.replace(/,/g, '').trim());
    if (!title.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      setSubmitError('Amount aur kharchay ka naam dono likhein.');
      hapticError();
      shake();
      return;
    }

    setSubmitError(null);
    try {
      await onAddTransaction({
        title: title.trim(),
        amount: numAmount,
        category,
        merchant: merchant.trim() || undefined,
        notes: notes.trim() || undefined,
        source: 'manual',
        date: 'Today',
      });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save this expense. Try again.');
      hapticError();
      shake();
      return;
    }

    setTitle('');
    setAmount('');
    setMerchant('');
    setNotes('');
    onClose();
  };

  const bump = (value: number) => {
    const current = Number(amount.replace(/,/g, '')) || 0;
    setAmount(String(current + value));
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={L('Naya Kharcha', 'New Expense', 'نیا خرچہ')}
      subtitle={L('Ghar ka roz marrah kharcha darj karein', 'Record a household expense', 'گھر کا روزمرہ خرچہ درج کریں')}
      icon={<IconBadge icon="add" gradient={gradients.brand} size={42} />}
      footer={
        <Animated.View style={shakeStyle}>
          <GradientButton
            label={saving ? L('Save ho raha hai…', 'Saving…', 'محفوظ ہو رہا ہے…') : L('Kharcha Save Karein', 'Save Expense', 'خرچہ محفوظ کریں')}
            icon="checkmark-circle"
            onPress={() => void handleSubmit()}
            loading={saving}
            size="lg"
          />
        </Animated.View>
      }
    >
      <View style={[styles.amountCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.amountLabel, { color: colors.textTertiary }]}>{L('RAQAM', 'AMOUNT', 'رقم')}</Text>
        <TextField
          prefix="Rs"
          big
          placeholder="0"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          containerStyle={{ marginBottom: SPACING.sm }}
          accessibilityLabel="Amount in rupees"
        />
        <View style={styles.quickRow}>
          {QUICK_AMOUNTS.map((value) => (
            <Chip key={value} label={`+${value.toLocaleString()}`} onPress={() => bump(value)} />
          ))}
        </View>
      </View>

      <TextField
        label={L('Kis cheez par kharcha?', 'What did you spend on?', 'کس چیز پر خرچ ہوا؟')}
        icon="pricetag"
        placeholder={L('Maslan: Atta 10kg, Doodh, Naan', 'e.g. Flour 10kg, Milk, Bread', 'مثلاً: آٹا ۱۰ کلو، دودھ، روٹی')}
        value={title}
        onChangeText={setTitle}
      />

      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{L('Category', 'Category', 'زمرہ')}</Text>
      <View style={styles.grid}>
        {CATEGORY_OPTIONS.map((id) => {
          const meta = getCategoryMeta(id);
          const selected = category === id;
          return (
            <PressableScale
              key={id}
              onPress={() => setCategory(id)}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
              style={[
                styles.catTile,
                {
                  backgroundColor: selected ? `${meta.color}22` : colors.surface,
                  borderColor: selected ? meta.color : colors.border,
                },
              ]}
            >
              <IconBadge icon={meta.icon} gradient={meta.gradient} size={36} soft={!selected} />
              <Text style={[styles.catText, { color: selected ? colors.text : colors.textSecondary }]} numberOfLines={1}>
                {L(meta.roman, meta.label, meta.urdu)}
              </Text>
              {selected ? (
                <View style={[styles.check, { backgroundColor: meta.color }]}>
                  <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>

      <TextField
        label={L('Dukan / Merchant (optional)', 'Store / Merchant (optional)', 'دکان / ادارہ (اختیاری)')}
        icon="storefront"
        placeholder={L('Maslan: Imtiaz, Shell, K-Electric', 'e.g. Imtiaz, Shell, K-Electric', 'مثلاً: امتیاز، شیل، کے الیکٹرک')}
        value={merchant}
        onChangeText={setMerchant}
      />
      <TextField
        label={L('Notes', 'Notes', 'نوٹس')}
        icon="chatbubble-ellipses"
        placeholder={L('Koi khaas baat…', 'Any notes…', 'کوئی خاص بات…')}
        value={notes}
        onChangeText={setNotes}
        multiline
      />

      {!!submitError && (
        <View style={[styles.error, { backgroundColor: colors.coralSoft }]}>
          <Ionicons name="alert-circle" size={16} color={colors.coral} />
          <Text style={[styles.errorText, { color: colors.coral }]}>{submitError}</Text>
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  amountCard: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.base,
    marginBottom: SPACING.base,
  },
  amountLabel: {
    fontSize: 10.5,
    fontFamily: FONT.heavy,
    letterSpacing: 1,
    marginBottom: SPACING.sm,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: FONT.bold,
    marginBottom: 8,
    marginLeft: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.base,
  },
  catTile: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    gap: 6,
  },
  catText: {
    fontSize: 11.5,
    fontFamily: FONT.bold,
  },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONT.semibold,
  },
});
