import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { GroceryItem } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { FadeIn, ND, PressableScale, ProgressRing, Skeleton, hapticError, hapticSuccess, stagger, useShake } from '../motion';
import { Chip, EmptyState, TextField, useFeedback } from '../ui';
import { money, pick, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

interface GroceryScreenProps {
  groceryItems: GroceryItem[];
  loading?: boolean;
  onRetry?: () => void;
  onToggleItem: (id: string) => Promise<void>;
  onAddItem: (item: Partial<GroceryItem>) => Promise<void>;
  onDeleteItem?: (id: string) => Promise<void>;
  groceryBudget?: number;
  actualSpent?: number;
  language?: AppLanguage;
}

const SUGGESTIONS = [
  { name: 'Doodh (2 Liter)', urdu: 'دودھ (۲ لیٹر)', english: 'Milk (2 Liter)', price: 420, qty: '2 L', emoji: '🥛' },
  { name: 'Anday (1 Dozen)', urdu: 'انڈے (۱ درجن)', english: 'Eggs (1 Dozen)', price: 340, qty: '1 Dozen', emoji: '🥚' },
  { name: 'Chini (5kg)', urdu: 'چینی (۵ کلو)', english: 'Sugar (5kg)', price: 750, qty: '5 kg', emoji: '🍬' },
  { name: 'Chai Patti (Tapal)', urdu: 'چائے کی پتی', english: 'Tea (475g)', price: 780, qty: '475g', emoji: '🍵' },
  { name: 'Ghee / Cooking Oil', urdu: 'گھی / کوکنگ آئل', english: 'Cooking Oil (5L)', price: 2900, qty: '5 L', emoji: '🫗' },
];

const Checkbox: React.FC<{ checked: boolean }> = ({ checked }) => {
  const { colors, gradients } = useTheme();
  const anim = useRef(new Animated.Value(checked ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: checked ? 1 : 0, useNativeDriver: ND, speed: 18, bounciness: 14 }).start();
  }, [checked, anim]);
  return (
    <View style={[styles.checkbox, { borderColor: checked ? colors.mint : colors.borderStrong }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim, transform: [{ scale: anim }] }]}>
        <LinearGradient colors={gradients.mint} style={[StyleSheet.absoluteFill, { borderRadius: 9 }]} />
      </Animated.View>
      <Animated.View style={{ transform: [{ scale: anim }, { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['-45deg', '0deg'] }) }] }}>
        <Ionicons name="checkmark" size={16} color="#062A1E" />
      </Animated.View>
    </View>
  );
};

export const GroceryScreen: React.FC<GroceryScreenProps> = ({
  groceryItems,
  loading = false,
  onRetry,
  onToggleItem,
  onAddItem,
  onDeleteItem,
  groceryBudget,
  actualSpent,
  language = 'roman_urdu',
}) => {
  const { colors, gradients } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
  const { toast } = useFeedback();
  const { shake, style: shakeStyle } = useShake();
  const [filterType, setFilterType] = useState<'all' | 'essential' | 'purchased'>('all');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  const totalEstimated = groceryItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const purchasedItems = groceryItems.filter((it) => it.checked);
  const totalPurchased = purchasedItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const hasBudget = !!groceryBudget && groceryBudget > 0;
  const spentSoFar = actualSpent !== undefined ? actualSpent : totalPurchased;
  const remainingInBudget = hasBudget ? Math.max(0, groceryBudget! - spentSoFar) : null;
  const progress = groceryItems.length ? purchasedItems.length / groceryItems.length : 0;

  // Celebrate when the whole list is ticked off.
  const allDone = groceryItems.length > 0 && purchasedItems.length === groceryItems.length;
  const wasAllDone = useRef(allDone);
  useEffect(() => {
    if (allDone && !wasAllDone.current) {
      toast({
        kind: 'success',
        title: L('Rashan mukammal! ✨', 'Grocery list complete! ✨', 'راشن مکمل ہو گیا! ✨'),
        message: L('Saari list khareed li — shabash!', 'All items checked off — great job!', 'تمام اشیاء خرید لی گئیں — شاباش!'),
        celebrate: true,
      });
    }
    wasAllDone.current = allDone;
  }, [allDone, toast, language]);

  const filteredItems = groceryItems.filter((it) => {
    if (filterType === 'essential') return it.isEssential;
    if (filterType === 'purchased') return it.checked;
    return true;
  });

  const submitAddItem = async (payload: Partial<GroceryItem>, clearInputs = false) => {
    if (savingItem) return;
    setSavingItem(true);
    try {
      await onAddItem(payload);
      hapticSuccess();
      if (clearInputs) {
        setNewItemName('');
        setNewItemPrice('');
        setNewItemQty('');
      }
    } catch {
      hapticError();
    } finally {
      setSavingItem(false);
    }
  };

  const handleAddNew = () => {
    if (!newItemName.trim()) {
      hapticError();
      shake();
      return;
    }
    const price = parseFloat(newItemPrice.replace(/[^0-9]/g, '')) || 0;
    void submitAddItem(
      {
        name: newItemName.trim(),
        quantity: newItemQty.trim() || '1 pack',
        estimatedPrice: price,
        isEssential: true,
        checked: false,
        category: 'Pantry',
      },
      true,
    );
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRetry ? <RefreshControl refreshing={false} onRefresh={onRetry} tintColor={colors.primary} colors={[colors.primary]} /> : undefined
      }
    >
      {/* Hero */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.heroShell, shadow(gradients.saffron[1], 16, 0.4)]}>
          <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroOrb} />
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroKicker}>{L('RASHAN PLAN', 'GROCERY PLAN', 'راشن پلان')}</Text>
                <Text style={styles.heroTitle}>{L('Is mahine ka sauda', 'Monthly pantry list', 'اس ماہ کا سودا')}</Text>
                <View style={styles.budgetPill}>
                  <Ionicons name="wallet" size={12} color="#3B1D00" />
                  <Text style={styles.budgetPillText}>
                    {hasBudget ? `${L('Budget', 'Budget', 'بجٹ')} ${money(groceryBudget!)}` : L('Budget set nahi', 'No budget set', 'بجٹ مقرر نہیں')}
                  </Text>
                </View>
              </View>
              <ProgressRing size={92} strokeWidth={10} progress={progress} colors={['#FFFFFF', '#FFF3D6']} trackColor="rgba(59,29,0,0.18)">
                <Text style={[styles.ringValue, NUMERIC]}>
                  {purchasedItems.length}/{groceryItems.length}
                </Text>
                <Text style={styles.ringLabel}>{L('khareeda', 'bought', 'خرید لیا')}</Text>
              </ProgressRing>
            </View>

            <View style={styles.heroStats}>
              {[
                { label: L('Plan', 'Planned', 'پلان'), value: money(totalEstimated) },
                { label: L('Kharcha', 'Spent', 'خرچہ'), value: money(spentSoFar) },
                { label: L('Baqi', 'Left', 'باقی'), value: remainingInBudget !== null ? money(remainingInBudget) : '—' },
              ].map((stat, index) => (
                <React.Fragment key={stat.label}>
                  {index > 0 && <View style={styles.statDivider} />}
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>{stat.label}</Text>
                    <Text style={[styles.statValue, NUMERIC]} numberOfLines={1} adjustsFontSizeToFit>
                      {stat.value}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </LinearGradient>
        </View>
      </FadeIn>

      {/* Add item */}
      <FadeIn delay={80} style={[styles.hPad, { marginTop: SPACING.lg }]}>
        <Animated.View style={[styles.addCard, { backgroundColor: colors.surface, borderColor: colors.border }, shakeStyle]}>
          <Text style={[styles.addTitle, { color: colors.text }]}>{L('Naya item add karein', 'Add new item', 'نیا سامان شامل کریں')}</Text>
          <TextField icon="basket" placeholder={L('Cheez ka naam (Atta 10kg, Doodh…)', 'Item name (Flour 10kg, Milk…)', 'چیز کا نام (آٹا، دودھ…)')} value={newItemName} onChangeText={setNewItemName} editable={!savingItem} containerStyle={{ marginBottom: SPACING.sm }} />
          <View style={styles.addRow}>
            <TextField placeholder={L('Miqdar (2kg)', 'Qty (2kg)', 'مقدار (۲ کلو)')} value={newItemQty} onChangeText={setNewItemQty} editable={!savingItem} containerStyle={{ flex: 1, marginBottom: 0 }} />
            <TextField prefix="Rs" placeholder={L('Qeemat', 'Price', 'قیمت')} keyboardType="numeric" value={newItemPrice} onChangeText={setNewItemPrice} editable={!savingItem} onSubmitEditing={handleAddNew} containerStyle={{ flex: 1, marginBottom: 0 }} />
            <PressableScale onPress={handleAddNew} disabled={savingItem} haptic="press" accessibilityLabel="Add item" style={[styles.addBtn, shadow(gradients.saffron[1], 8, 0.4)]}>
              <LinearGradient colors={gradients.saffron} style={styles.addBtnGradient}>
                {savingItem ? <ActivityIndicator size="small" color="#3B1D00" /> : <Ionicons name="add" size={24} color="#3B1D00" />}
              </LinearGradient>
            </PressableScale>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions}>
            {SUGGESTIONS.map((sug) => {
              const displayName = L(sug.name, sug.english, sug.urdu);
              return (
                <PressableScale
                  key={sug.name}
                  disabled={savingItem}
                  onPress={() => void submitAddItem({ name: displayName, urduName: sug.urdu, quantity: sug.qty, estimatedPrice: sug.price, isEssential: true, checked: false, category: 'Pantry' })}
                  style={[styles.suggestion, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                >
                  <Text style={{ fontFamily: FONT.regular, fontSize: 16 }}>{sug.emoji}</Text>
                  <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Ionicons name="add-circle" size={16} color={colors.saffron} />
                </PressableScale>
              );
            })}
          </ScrollView>
        </Animated.View>
      </FadeIn>

      {/* Filters */}
      <FadeIn delay={120} style={[styles.hPad, styles.filters]}>
        <Chip label={L('Sab', 'All', 'تمام')} trailing={String(groceryItems.length)} selected={filterType === 'all'} onPress={() => setFilterType('all')} />
        <Chip label={L('Zaroori', 'Essential', 'ضروری')} icon="star" trailing={String(groceryItems.filter((i) => i.isEssential).length)} selected={filterType === 'essential'} onPress={() => setFilterType('essential')} color={colors.saffron} />
        <Chip label={L('Khareed liya', 'Bought', 'خرید لیا')} icon="checkmark-done" trailing={String(purchasedItems.length)} selected={filterType === 'purchased'} onPress={() => setFilterType('purchased')} color={colors.mint} />
      </FadeIn>

      {/* Items */}
      <View style={styles.hPad}>
        {loading && groceryItems.length === 0 ? (
          [0, 1, 2].map((i) => <Skeleton key={i} height={66} radius={RADIUS.lg} color={colors.surface} style={{ marginBottom: SPACING.sm }} />)
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon="basket"
            gradient={gradients.saffron}
            title={groceryItems.length === 0 ? L('List khaali hai', 'List is empty', 'فہرست خالی ہے') : L('Yahan kuch nahi', 'Nothing here', 'یہاں کچھ نہیں')}
            message={groceryItems.length === 0 ? L('Upar se item add karein — seedha database mein save hoga.', 'Add an item above — saved directly to your database.', 'اوپر سے سامان شامل کریں — براہِ راست ڈیٹا بیس میں محفوظ ہوگا۔') : L('Doosra filter try karein.', 'Try another filter.', 'دوسرا فلٹر آزمائیں۔')}
          />
        ) : (
          filteredItems.map((item, index) => (
            <FadeIn key={item.id} delay={stagger(index, 140, 40, 10)}>
              <View
                style={[
                  styles.item,
                  {
                    backgroundColor: item.checked ? colors.mintSoft : colors.surface,
                    borderColor: item.checked ? `${colors.mint}55` : colors.border,
                  },
                ]}
              >
                <PressableScale onPress={() => void onToggleItem(item.id)} scaleTo={0.97} style={styles.itemTouch} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }}>
                  <Checkbox checked={item.checked} />
                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemName, { color: item.checked ? colors.textTertiary : colors.text }, item.checked && styles.strike]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={styles.itemMeta}>
                      {item.urduName ? <Text style={[styles.itemSub, { color: colors.textSecondary }]}>{item.urduName}</Text> : null}
                      <Text style={[styles.itemSub, { color: colors.textTertiary }]}>{item.quantity}</Text>
                      {item.isEssential ? <Ionicons name="star" size={10} color={colors.saffron} /> : null}
                    </View>
                  </View>
                  <Text style={[styles.itemPrice, NUMERIC, { color: item.checked ? colors.mint : colors.text }]}>{money(item.estimatedPrice)}</Text>
                </PressableScale>
                {onDeleteItem ? (
                  <PressableScale onPress={() => void onDeleteItem(item.id)} hitSlop={8} accessibilityLabel={`Delete ${item.name}`} style={[styles.deleteBtn, { backgroundColor: colors.coralSoft }]}>
                    <Ionicons name="trash" size={13} color={colors.coral} />
                  </PressableScale>
                ) : null}
              </View>
            </FadeIn>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: { marginHorizontal: SPACING.lg },
  heroShell: { borderRadius: RADIUS.xxl },
  hero: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: -80,
    left: -60,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  heroKicker: {
    color: 'rgba(59,29,0,0.7)',
    fontSize: 10.5,
    fontFamily: FONT.black,
    letterSpacing: 1,
  },
  heroTitle: {
    color: '#2A1400',
    fontSize: 23,
    fontFamily: FONT.black,
    letterSpacing: -0.5,
    marginTop: 4,
  },
  budgetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
  },
  budgetPillText: { color: '#3B1D00', fontSize: 12, fontFamily: FONT.heavy },
  ringValue: { color: '#2A1400', fontSize: 18, fontFamily: FONT.black },
  ringLabel: { color: 'rgba(42,20,0,0.7)', fontSize: 10, fontFamily: FONT.bold },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.lg,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statLabel: { color: 'rgba(42,20,0,0.7)', fontSize: 11, fontFamily: FONT.bold },
  statValue: { color: '#2A1400', fontSize: 14.5, fontFamily: FONT.black, marginTop: 2 },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(42,20,0,0.15)' },
  addCard: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.base,
  },
  addTitle: { fontSize: 15, fontFamily: FONT.heavy, marginBottom: SPACING.md },
  addRow: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
  addBtn: { width: 50, height: 50, borderRadius: 16 },
  addBtnGradient: { flex: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  suggestions: { gap: SPACING.sm, paddingTop: SPACING.md },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  suggestionText: { fontSize: 12, fontFamily: FONT.bold },
  filters: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.lg, marginBottom: SPACING.md, flexWrap: 'wrap' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginBottom: SPACING.sm,
    paddingRight: SPACING.md,
  },
  itemTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  itemInfo: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 14, fontFamily: FONT.heavy },
  strike: { textDecorationLine: 'line-through' },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  itemSub: { fontSize: 11.5, fontFamily: FONT.semibold },
  itemPrice: { fontSize: 13.5, fontFamily: FONT.black },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
