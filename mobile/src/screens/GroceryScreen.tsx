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
      category: 'Pantry',
    });
    setNewItemName('');
    setNewItemPrice('');
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Banner: Grocery Budget Card */}
      <View style={[styles.plannerHeaderCard, SHADOWS.card]}>
        <Text style={styles.plannerHeading}>Grocery Plan</Text>
        <Text style={styles.plannerSub}>Smart monthly grocery budget tracker</Text>

        <View style={styles.budgetRow}>
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Planned</Text>
            <Text style={styles.bValue}>Rs. {totalEstimated.toLocaleString()}</Text>
          </View>
          <View style={styles.bDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Purchased</Text>
            <Text style={[styles.bValue, { color: COLORS.royalBlue }]}>
              Rs. {totalPurchased.toLocaleString()}
            </Text>
          </View>
          <View style={styles.bDivider} />
          <View style={styles.budgetCol}>
            <Text style={styles.bLabel}>Remaining</Text>
            <Text style={[styles.bValue, { color: '#FFFFFF' }]}>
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
      <View style={styles.addInputRow}>
        <TextInput
          style={styles.nameInput}
          placeholder="Add grocery item (e.g. Atta 10kg)"
          placeholderTextColor={COLORS.charcoalLight}
          value={newItemName}
          onChangeText={setNewItemName}
        />
        <TextInput
          style={styles.priceInput}
          placeholder="Rs."
          placeholderTextColor={COLORS.charcoalLight}
          keyboardType="numeric"
          value={newItemPrice}
          onChangeText={setNewItemPrice}
        />
        <TouchableOpacity style={styles.addItemBtn} onPress={handleAddNew} activeOpacity={0.8}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Grocery Items List */}
      <View style={styles.itemsList}>
        {filteredItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.itemCard, item.checked && styles.itemCardChecked, SHADOWS.subtle]}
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
              <Text style={styles.itemQuantity}>{item.quantity}</Text>
            </View>

            <Text style={[styles.itemPrice, item.checked && styles.itemPriceChecked]}>
              Rs. {item.estimatedPrice.toLocaleString()}
            </Text>
          </TouchableOpacity>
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
    fontSize: 20,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  plannerSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
    marginBottom: SPACING.md,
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
  addInputRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.md,
    gap: SPACING.sm,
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
    width: 70,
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
