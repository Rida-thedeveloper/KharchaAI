import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ExpenseCategory } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../theme/tokens';

interface CategoryPillsProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  categoriesWithTotals?: { [key: string]: number };
}

export const CATEGORIES: { id: string; label: string; urdu: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'All', urdu: 'تمام', icon: 'apps-outline' },
  { id: 'groceries', label: 'Groceries', urdu: 'راشن', icon: 'basket-outline' },
  { id: 'electricity', label: 'Electricity', urdu: 'بجلی', icon: 'flash-outline' },
  { id: 'gas', label: 'Sui Gas', urdu: 'سوئی گیس', icon: 'flame-outline' },
  { id: 'transport', label: 'Fuel/Commute', urdu: 'پٹرول', icon: 'car-outline' },
  { id: 'healthcare', label: 'Medical', urdu: 'دوا / ہسپتال', icon: 'medkit-outline' },
  { id: 'education', label: 'Education', urdu: 'تعلیم', icon: 'school-outline' },
  { id: 'other', label: 'Others', urdu: 'متفرق', icon: 'ellipsis-horizontal-outline' },
];

export const CategoryPills: React.FC<CategoryPillsProps> = ({
  selectedCategory,
  onSelectCategory,
  categoriesWithTotals,
}) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContainer}
    >
      {CATEGORIES.map((cat) => {
        const isSelected = selectedCategory === cat.id;
        const total = categoriesWithTotals ? categoriesWithTotals[cat.id] : undefined;

        return (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.pill,
              isSelected ? styles.pillActive : styles.pillInactive,
            ]}
            onPress={() => onSelectCategory(cat.id)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={cat.icon}
              size={15}
              color={isSelected ? COLORS.textInverse : COLORS.textSecondary}
              style={styles.pillIcon}
            />
            <Text
              style={[
                styles.pillText,
                isSelected ? styles.pillTextActive : styles.pillTextInactive,
              ]}
            >
              {cat.label}
            </Text>
            {total !== undefined && total > 0 && (
              <View
                style={[
                  styles.countBadge,
                  isSelected ? styles.countBadgeActive : styles.countBadgeInactive,
                ]}
              >
                <Text
                  style={[
                    styles.countBadgeText,
                    isSelected ? styles.countBadgeTextActive : styles.countBadgeTextInactive,
                  ]}
                >
                  Rs. {Math.round(total / 1000)}k
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    paddingHorizontal: SPACING.base,
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary,
  },
  pillInactive: {
    backgroundColor: COLORS.surfaceCard,
    borderColor: COLORS.surfaceBorder,
  },
  pillIcon: {
    marginRight: 6,
  },
  pillText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  pillTextActive: {
    color: COLORS.textInverse,
  },
  pillTextInactive: {
    color: COLORS.textPrimary,
  },
  countBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
  },
  countBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  countBadgeInactive: {
    backgroundColor: COLORS.surfaceSubtle,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  countBadgeTextActive: {
    color: COLORS.textInverse,
  },
  countBadgeTextInactive: {
    color: COLORS.textSecondary,
  },
});
