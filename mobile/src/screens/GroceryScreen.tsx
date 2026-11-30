import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { GroceryItem } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { FadeIn, ND, PressableScale, ProgressRing, hapticError, hapticSuccess, stagger, useShake } from '../motion';
import { Chip, EmptyState, TextField, useFeedback } from '../ui';
import { money } from '../utils/format';

interface GroceryScreenProps {
  groceryItems: GroceryItem[];
  onToggleItem: (id: string) => void;
  onAddItem: (item: Partial<GroceryItem>) => void;
  onDeleteItem?: (id: string) => void;
  groceryBudget?: number;
  actualSpent?: number;
}

const SUGGESTIONS = [
  { name: 'Doodh (2 Liter)', price: 420, qty: '2 L' },
  { name: 'Anday (1 Dozen)', price: 340, qty: '1 Dozen' },
  { name: 'Chini (5kg)', price: 750, qty: '5 kg' },
  { name: 'Chai Patti (Tapal)', price: 780, qty: '475g' },
  { name: 'Ghee / Cooking Oil', price: 2900, qty: '5 L' },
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
        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
};

export const GroceryScreen: React.FC<GroceryScreenProps> = ({
  groceryItems,
  onToggleItem,
  onAddItem,
  onDeleteItem,
  groceryBudget,
  actualSpent,
}) => {
  const { colors, gradients } = useTheme();
  const { toast } = useFeedback();
  const { shake, style: shakeStyle } = useShake();
  const [filterType, setFilterType] = useState<'all' | 'essential' | 'purchased'>('all');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQty, setNewItemQty] = useState('');

  const totalEstimated = groceryItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const purchasedItems = groceryItems.filter((it) => it.checked);
  const totalPurchased = purchasedItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const hasBudget = !!groceryBudget && groceryBudget > 0;
  const effectiveBudget = hasBudget ? groceryBudget! : 15000;
  const spentSoFar = actualSpent !== undefined ? actualSpent : totalPurchased;
  const remainingInBudget = Math.max(0, effectiveBudget - spentSoFar);
  const progress = groceryItems.length ? purchasedItems.length / groceryItems.length : 0;

  // Celebrate when the whole list is ticked off.
  const allDone = groceryItems.length > 0 && purchasedItems.length === groceryItems.length;
  const wasAllDone = useRef(allDone);
  useEffect(() => {
    if (allDone && !wasAllDone.current) {
      toast({ kind: 'success', title: 'Grocery list complete', message: 'All planned items are marked as purchased.' });
    }
    wasAllDone.current = allDone;
  }, [allDone, toast]);

  const filteredItems = groceryItems.filter((it) => {
    if (filterType === 'essential') return it.isEssential;
    if (filterType === 'purchased') return it.checked;
    return true;
  });

  const handleAddNew = () => {
    if (!newItemName.trim()) {
      hapticError();
      shake();
      return;
    }
    const price = parseFloat(newItemPrice.replace(/[^0-9]/g, '')) || 500;
    onAddItem({
      name: newItemName.trim(),
      quantity: newItemQty.trim() || '1 pack',
      estimatedPrice: price,
      isEssential: true,
      checked: false,
      category: 'Pantry',
    });
    hapticSuccess();
    setNewItemName('');
    setNewItemPrice('');
    setNewItemQty('');
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {/* Hero */}
      <FadeIn from="scale" style={styles.hPad}>
        <View style={[styles.heroShell, shadow('#000', 12, 0.22)]}>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }]}>
            <View style={styles.heroOrb} />
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroKicker}>GROCERY PLAN</Text>
                <Text style={styles.heroTitle}>This month's list</Text>
                <View style={styles.budgetPill}>
                  <Ionicons name="wallet-outline" size={12} color="#FFFFFF" />
                  <Text style={styles.budgetPillText}>
                    {hasBudget ? `Budget ${money(effectiveBudget)}` : `Default ${money(effectiveBudget)}`}
                  </Text>
                </View>
              </View>
              <ProgressRing size={92} progress={progress} colors={['#8FE3C2', '#34C38F']} trackColor="rgba(255,255,255,0.12)" strokeWidth={8}>
                <Text style={[styles.ringValue, NUMERIC]}>
                  {purchasedItems.length}/{groceryItems.length}
                </Text>
                <Text style={styles.ringLabel}>bought</Text>
              </ProgressRing>
            </View>

            <View style={styles.heroStats}>
              {[
                { label: 'Planned', value: money(totalEstimated) },
                { label: 'Spent', value: money(spentSoFar) },
                { label: 'Remaining', value: money(remainingInBudget) },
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
          <Text style={[styles.addTitle, { color: colors.text }]}>Add item</Text>
          <TextField icon="basket" placeholder="Item name (e.g. Atta 10kg)" value={newItemName} onChangeText={setNewItemName} containerStyle={{ marginBottom: SPACING.sm }} />
          <View style={styles.addRow}>
            <TextField placeholder="Qty (2kg)" value={newItemQty} onChangeText={setNewItemQty} containerStyle={{ flex: 1, marginBottom: 0 }} />
            <TextField prefix="Rs" placeholder="Price" keyboardType="numeric" value={newItemPrice} onChangeText={setNewItemPrice} onSubmitEditing={handleAddNew} containerStyle={{ flex: 1, marginBottom: 0 }} />
            <PressableScale onPress={handleAddNew} haptic="press" accessibilityLabel="Add item" style={styles.addBtn}>
              <LinearGradient colors={gradients.brand} style={styles.addBtnGradient}>
                <Ionicons name="add" size={24} color="#FFFFFF" />
              </LinearGradient>
            </PressableScale>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions}>
            {SUGGESTIONS.map((sug) => (
              <PressableScale
                key={sug.name}
                onPress={() => {
                  onAddItem({ name: sug.name, quantity: sug.qty, estimatedPrice: sug.price, isEssential: true, checked: false, category: 'Pantry' });
                  hapticSuccess();
                }}
                style={[styles.suggestion, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              >
                <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>
                  {sug.name}
                </Text>
                <Ionicons name="add" size={15} color={colors.primaryText} />
              </PressableScale>
            ))}
          </ScrollView>
        </Animated.View>
      </FadeIn>

      {/* Filters */}
      <FadeIn delay={120} style={[styles.hPad, styles.filters]}>
        <Chip label="All" trailing={String(groceryItems.length)} selected={filterType === 'all'} onPress={() => setFilterType('all')} />
        <Chip label="Essentials" icon="star" trailing={String(groceryItems.filter((i) => i.isEssential).length)} selected={filterType === 'essential'} onPress={() => setFilterType('essential')} color={colors.saffron} />
        <Chip label="Purchased" icon="checkmark-done" trailing={String(purchasedItems.length)} selected={filterType === 'purchased'} onPress={() => setFilterType('purchased')} color={colors.mint} />
      </FadeIn>

      {/* Items */}
      <View style={styles.hPad}>
        {filteredItems.length === 0 ? (
          <EmptyState
            icon="basket"
            gradient={gradients.saffron}
            title={groceryItems.length === 0 ? 'Your list is empty' : 'No items here'}
            message={groceryItems.length === 0 ? 'Add an item above or tap a suggestion.' : 'Try a different filter.'}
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
                <PressableScale onPress={() => onToggleItem(item.id)} scaleTo={0.97} style={styles.itemTouch} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }}>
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
                  <PressableScale onPress={() => onDeleteItem(item.id)} hitSlop={8} accessibilityLabel={`Delete ${item.name}`} style={[styles.deleteBtn, { backgroundColor: colors.coralSoft }]}>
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
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  heroKicker: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: 1,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: -0.5,
    marginTop: 4,
  },
  budgetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
  },
  budgetPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.heavy },
  ringValue: { color: '#FFFFFF', fontSize: 18, fontWeight: TYPOGRAPHY.fontWeights.black },
  ringLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: TYPOGRAPHY.fontWeights.bold },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.lg,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.bold },
  statValue: { color: '#FFFFFF', fontSize: 14.5, fontWeight: TYPOGRAPHY.fontWeights.black, marginTop: 2 },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.12)' },
  addCard: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.base,
  },
  addTitle: { fontSize: 15, fontWeight: TYPOGRAPHY.fontWeights.heavy, marginBottom: SPACING.md },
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
  suggestionText: { fontSize: 12, fontWeight: TYPOGRAPHY.fontWeights.bold },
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
  itemName: { fontSize: 14, fontWeight: TYPOGRAPHY.fontWeights.heavy },
  strike: { textDecorationLine: 'line-through' },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  itemSub: { fontSize: 11.5, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  itemPrice: { fontSize: 13.5, fontWeight: TYPOGRAPHY.fontWeights.black },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
