import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GroceryItem } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface GroceryScreenProps {
  groceryItems: GroceryItem[];
  onToggleItem: (id: string) => void;
  onAddItem: (item: Partial<GroceryItem>) => void;
}

export const GroceryScreen: React.FC<GroceryScreenProps> = ({
  groceryItems,
  onToggleItem,
  onAddItem,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'essential' | 'purchased'>('all');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');

  const totalEstimated = groceryItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const totalPurchased = groceryItems
    .filter((it) => it.checked)
    .reduce((acc, it) => acc + it.estimatedPrice, 0);
  const remainingInBudget = Math.max(0, 15000 - totalPurchased);

  const filteredItems = groceryItems.filter((it) => {
    if (filterType === 'essential') return it.isEssential;
    if (filterType === 'purchased') return it.checked;
    return true;
  });

  const handleAddNew = () => {
    if (!newItemName.trim()) return;
    const price = parseFloat(newItemPrice.replace(/[^0-9]/g, '')) || 500;
    onAddItem({
      name: newItemName.trim(),
      quantity: '1 pack',
      estimatedPrice: price,
      isEssential: true,
      checked: false,
      category: 'General Kiryana',
    });
    setNewItemName('');
    setNewItemPrice('');
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Banner: Smart Grocery Agent */}
      <View style={[styles.plannerHeaderCard, SHADOWS.card]}>
        <View style={styles.agentTagRow}>
          <View style={styles.agentBadge}>
            <Ionicons name="sparkles" size={13} color={COLORS.brandAccentGold} />
            <Text style={styles.agentBadgeText}>Gemini Smart Planner</Text>
          </View>
          <Text style={styles.urduHeaderTitle}>راشن کا اسمارٹ پلانر</Text>
        </View>

        <Text style={styles.plannerHeading}>Household Grocery Budget</Text>
        <Text style={styles.plannerSub}>
          Optimized for local Pakistani retail stores (Imtiaz, Chase Up, Local Kiryana)
        </Text>

        <View style={styles.budgetRow}>
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Planned Total</Text>
            <Text style={styles.bValue}>Rs. {totalEstimated.toLocaleString()}</Text>
          </View>
          <View style={styles.verticalDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Purchased</Text>
            <Text style={[styles.bValue, { color: COLORS.brandPrimaryLight }]}>
              Rs. {totalPurchased.toLocaleString()}
            </Text>
          </View>
          <View style={styles.verticalDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Budget Left</Text>
            <Text style={[styles.bValue, { color: COLORS.brandAccentGoldLight }]}>
              Rs. {remainingInBudget.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>

      {/* AI Bulk Buy Recommendation */}
      <View style={styles.savingTipCard}>
        <Ionicons name="bulb-outline" size={20} color={COLORS.brandAccentGold} />
        <View style={styles.tipTextCol}>
          <Text style={styles.tipTitle}>Bulk Buying Optimization</Text>
          <Text style={styles.tipBody}>
            Buying 10kg Atta + 5L Habib Oil together saves Rs. 420 compared to weekly small purchases.
          </Text>
        </View>
      </View>

      {/* Quick Filter Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabBtn, filterType === 'all' && styles.tabBtnActive]}
          onPress={() => setFilterType('all')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabText, filterType === 'all' && styles.tabTextActive]}>
            All Items ({groceryItems.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, filterType === 'essential' && styles.tabBtnActive]}
          onPress={() => setFilterType('essential')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabText, filterType === 'essential' && styles.tabTextActive]}>
            Essentials (ضروری)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, filterType === 'purchased' && styles.tabBtnActive]}
          onPress={() => setFilterType('purchased')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabText, filterType === 'purchased' && styles.tabTextActive]}>
            Bought ({groceryItems.filter((i) => i.checked).length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quick Add Grocery Item */}
      <View style={styles.quickAddCard}>
        <TextInput
          style={styles.addNameInput}
          placeholder="Add item (e.g. Chai, Daal Masoor, Eggs)"
          placeholderTextColor={COLORS.textTertiary}
          value={newItemName}
          onChangeText={setNewItemName}
        />
        <TextInput
          style={styles.addPriceInput}
          placeholder="Rs."
          placeholderTextColor={COLORS.textTertiary}
          keyboardType="numeric"
          value={newItemPrice}
          onChangeText={setNewItemPrice}
        />
        <TouchableOpacity style={styles.addItemBtn} onPress={handleAddNew} activeOpacity={0.8}>
          <Ionicons name="add" size={20} color={COLORS.textInverse} />
        </TouchableOpacity>
      </View>

      {/* Grocery Items List */}
      <View style={styles.itemsList}>
        {filteredItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.groceryRow, item.checked && styles.groceryRowChecked]}
            onPress={() => onToggleItem(item.id)}
            activeOpacity={0.75}
          >
            <View
              style={[
                styles.checkboxBox,
                item.checked ? styles.checkboxChecked : styles.checkboxUnchecked,
              ]}
            >
              {item.checked && <Ionicons name="checkmark" size={14} color={COLORS.textInverse} />}
            </View>

            <View style={styles.itemDetailCol}>
              <View style={styles.itemTitleRow}>
                <Text
                  style={[
                    styles.itemNameText,
                    item.checked && styles.itemNameChecked,
                  ]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {item.isEssential && (
                  <View style={styles.essentialPill}>
                    <Text style={styles.essentialText}>Essential</Text>
                  </View>
                )}
              </View>
              {item.urduName && (
                <Text style={styles.urduItemName}>{item.urduName}</Text>
              )}
              <Text style={styles.qtyText}>
                {item.quantity} • {item.category}
              </Text>
            </View>

            <View style={styles.priceCol}>
              <Text style={styles.itemEstPrice}>
                Rs. {item.estimatedPrice.toLocaleString()}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    paddingHorizontal: SPACING.base,
  },
  plannerHeaderCard: {
    backgroundColor: COLORS.brandPrimaryDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#065F46',
  },
  agentTagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  agentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(217, 119, 6, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    gap: 4,
  },
  agentBadgeText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandAccentGoldLight,
  },
  urduHeaderTitle: {
    fontSize: 12,
    color: '#A7F3D0',
  },
  plannerHeading: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textInverse,
    marginTop: 4,
  },
  plannerSub: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: '#D1FAE5',
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  budgetCol: {
    flex: 1,
  },
  bLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  bValue: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textInverse,
    marginTop: 2,
  },
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: SPACING.xs,
  },
  savingTipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tipTextCol: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
  tipTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#92400E',
  },
  tipBody: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  tabBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  tabBtnActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary,
  },
  tabText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.textInverse,
  },
  quickAddCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    padding: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginBottom: SPACING.md,
    gap: 6,
  },
  addNameInput: {
    flex: 1,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    fontSize: TYPOGRAPHY.fontSizes.body,
    color: COLORS.textPrimary,
  },
  addPriceInput: {
    width: 65,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 6,
    fontSize: TYPOGRAPHY.fontSizes.body,
    color: COLORS.textPrimary,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.surfaceBorder,
    textAlign: 'center',
  },
  addItemBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    gap: SPACING.xs,
  },
  groceryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  groceryRowChecked: {
    backgroundColor: '#F9FAFB',
    opacity: 0.7,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  checkboxChecked: {
    backgroundColor: COLORS.brandPrimary,
  },
  checkboxUnchecked: {
    borderWidth: 2,
    borderColor: COLORS.textTertiary,
  },
  itemDetailCol: {
    flex: 1,
    paddingRight: SPACING.xs,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemNameText: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.textTertiary,
  },
  essentialPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADIUS.xs,
  },
  essentialText: {
    fontSize: 9,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#15803D',
  },
  urduItemName: {
    fontSize: 11,
    color: COLORS.brandPrimaryMedium,
    marginTop: 1,
  },
  qtyText: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.textTertiary,
    marginTop: 2,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  itemEstPrice: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
});
