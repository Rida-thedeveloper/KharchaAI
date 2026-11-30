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
  onDeleteItem?: (id: string) => void;
  groceryBudget?: number;
  actualSpent?: number;
}

export const GroceryScreen: React.FC<GroceryScreenProps> = ({
  groceryItems,
  onToggleItem,
  onAddItem,
  onDeleteItem,
  groceryBudget,
  actualSpent,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'essential' | 'purchased'>('all');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQty, setNewItemQty] = useState('');

  const totalEstimated = groceryItems.reduce((acc, it) => acc + it.estimatedPrice, 0);
  const totalPurchased = groceryItems
    .filter((it) => it.checked)
    .reduce((acc, it) => acc + it.estimatedPrice, 0);
  
  const effectiveBudget = groceryBudget && groceryBudget > 0 ? groceryBudget : 15000;
  const spentSoFar = actualSpent !== undefined ? actualSpent : totalPurchased;
  const remainingInBudget = Math.max(0, effectiveBudget - spentSoFar);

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
      quantity: newItemQty.trim() || '1 pack',
      estimatedPrice: price,
      isEssential: true,
      checked: false,
      category: 'Pantry',
    });
    setNewItemName('');
    setNewItemPrice('');
    setNewItemQty('');
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Banner: Grocery Budget Card */}
      <View style={[styles.plannerHeaderCard, SHADOWS.card]}>
        <View style={styles.headerTitleRow}>
          <View style={{ flex: 1, flexShrink: 1 }}>
            <Text style={styles.plannerHeading}>Grocery Plan / راشن پلان</Text>
            <Text style={styles.plannerSub}>Smart monthly grocery budget tracker</Text>
          </View>
          <View style={styles.budgetBadge}>
            <Text style={styles.budgetBadgeText}>Budget: Rs. {effectiveBudget.toLocaleString()}</Text>
          </View>
        </View>

        <View style={styles.budgetRow}>
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Planned (Est.)</Text>
            <Text style={styles.bValue}>Rs. {totalEstimated.toLocaleString()}</Text>
          </View>
          <View style={styles.bDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Purchased / Kharcha</Text>
            <Text style={[styles.bValue, { color: '#6EE7B7' }]}>
              Rs. {spentSoFar.toLocaleString()}
            </Text>
          </View>
          <View style={styles.bDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Remaining</Text>
            <Text style={[styles.bValue, { color: remainingInBudget > 0 ? '#FFFFFF' : '#FCA5A5' }]}>
              Rs. {remainingInBudget.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filterType === 'all' && styles.filterChipActive]}
          onPress={() => setFilterType('all')}
        >
          <Text style={[styles.filterText, filterType === 'all' && styles.filterTextActive]}>
            All ({groceryItems.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterType === 'essential' && styles.filterChipActive]}
          onPress={() => setFilterType('essential')}
        >
          <Text style={[styles.filterText, filterType === 'essential' && styles.filterTextActive]}>
            Essentials
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterType === 'purchased' && styles.filterChipActive]}
          onPress={() => setFilterType('purchased')}
        >
          <Text style={[styles.filterText, filterType === 'purchased' && styles.filterTextActive]}>
            Purchased
          </Text>
        </TouchableOpacity>
      </View>

      {/* Add New Grocery Item Input */}
      <View style={styles.addInputSection}>
        <Text style={styles.addSectionHeading}>Naya Rashan / Item Add Karein</Text>
        <View style={styles.addInputRow}>
          <TextInput
            style={styles.nameInput}
            placeholder="Cheez ka naam (e.g. Atta 10kg, Doodh)"
            placeholderTextColor={COLORS.charcoalLight}
            value={newItemName}
            onChangeText={setNewItemName}
          />
          <TextInput
            style={styles.qtyInput}
            placeholder="Qty (2kg)"
            placeholderTextColor={COLORS.charcoalLight}
            value={newItemQty}
            onChangeText={setNewItemQty}
          />
          <TextInput
            style={styles.priceInput}
            placeholder="Rs."
            placeholderTextColor={COLORS.charcoalLight}
            keyboardType="numeric"
            value={newItemPrice}
            onChangeText={setNewItemPrice}
            onSubmitEditing={handleAddNew}
          />
          <TouchableOpacity style={styles.addItemBtn} onPress={handleAddNew} activeOpacity={0.8}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Quick Suggestion Chips */}
        <View style={styles.quickChipsRow}>
          {[
            { name: 'Doodh (2 Liter)', price: 420, qty: '2 L' },
            { name: 'Anday (1 Dozen)', price: 340, qty: '1 Dozen' },
            { name: 'Chini (5kg)', price: 750, qty: '5 kg' },
            { name: 'Chai Patti (Tapal)', price: 780, qty: '475g' },
            { name: 'Ghee / Cooking Oil', price: 2900, qty: '5 L' },
          ].map((sug, i) => (
            <TouchableOpacity
              key={i}
              style={styles.quickChip}
              onPress={() => {
                onAddItem({
                  name: sug.name,
                  quantity: sug.qty,
                  estimatedPrice: sug.price,
                  isEssential: true,
                  checked: false,
                  category: 'Pantry',
                });
              }}
            >
              <Text style={styles.quickChipText}>+ {sug.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Grocery Items List */}
      <View style={styles.itemsList}>
        {filteredItems.map((item) => (
          <View
            key={item.id}
            style={[styles.itemCard, item.checked && styles.itemCardChecked, SHADOWS.subtle]}
          >
            <TouchableOpacity
              style={styles.itemTouchArea}
              onPress={() => onToggleItem(item.id)}
              activeOpacity={0.75}
            >
              <View style={[styles.checkbox, item.checked && styles.checkboxChecked]}>
                {item.checked && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>

              <View style={styles.itemInfo}>
                <Text style={[styles.itemName, item.checked && styles.itemNameChecked]}>
                  {item.name}
                </Text>
                {item.urduName ? (
                  <Text style={styles.itemUrduName}>{item.urduName}</Text>
                ) : null}
                <Text style={styles.itemQuantity}>{item.quantity}</Text>
              </View>

              <Text style={[styles.itemPrice, item.checked && styles.itemPriceChecked]}>
                Rs. {item.estimatedPrice.toLocaleString()}
              </Text>
            </TouchableOpacity>

            {onDeleteItem ? (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => onDeleteItem(item.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              </TouchableOpacity>
            ) : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  plannerHeaderCard: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
  },
  plannerHeading: {
    fontSize: 18,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  plannerSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  budgetBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    flexShrink: 0,
    maxWidth: 130,
  },
  budgetBadgeText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    flexShrink: 1,
  },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  budgetCol: {
    flex: 1,
    alignItems: 'center',
  },
  bLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 2,
  },
  bValue: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  bDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.base,
    gap: SPACING.sm,
  },
  filterChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  filterChipActive: {
    backgroundColor: COLORS.royalBlue,
    borderColor: COLORS.royalBlue,
  },
  filterText: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  addInputSection: {
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.md,
  },
  addSectionHeading: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoalMuted,
    marginBottom: SPACING.xs,
  },
  addInputRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    overflow: 'hidden',
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  quickChip: {
    backgroundColor: COLORS.iceBlue,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  quickChipText: {
    fontSize: 11,
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  nameInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  priceInput: {
    width: 65,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    textAlign: 'center',
  },
  qtyInput: {
    width: 80,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    textAlign: 'center',
  },
  addItemBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.md,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  itemCardChecked: {
    backgroundColor: '#F8FAFC',
    opacity: 0.7,
  },
  itemTouchArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteBtn: {
    padding: SPACING.xs,
    marginLeft: SPACING.sm,
  },
  itemUrduName: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginTop: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.charcoalLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  checkboxChecked: {
    backgroundColor: COLORS.royalBlue,
    borderColor: COLORS.royalBlue,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.charcoalLight,
  },
  itemQuantity: {
    fontSize: 12,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  itemPriceChecked: {
    color: COLORS.charcoalLight,
  },
});
