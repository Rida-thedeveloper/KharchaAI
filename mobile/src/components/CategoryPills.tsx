import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../theme/tokens';

interface CategoryPillsProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  categoriesWithTotals?: { [key: string]: number };
}

export const CATEGORIES: { id: string; label: string; urdu: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'All', urdu: 'تمام', icon: 'apps-outline' },
  { id: 'groceries', label: 'Groceries', urdu: 'راشن', icon: 'cart-outline' },
  { id: 'electricity', label: 'Electricity', urdu: 'بجلی', icon: 'flash-outline' },
  { id: 'gas', label: 'Sui Gas', urdu: 'سوئی گیس', icon: 'flame-outline' },
  { id: 'transport', label: 'Fuel/Transport', urdu: 'پٹرول', icon: 'car-outline' },
  { id: 'healthcare', label: 'Medical', urdu: 'دوا', icon: 'medkit-outline' },
  { id: 'education', label: 'Education', urdu: 'تعلیم', icon: 'school-outline' },
  { id: 'other', label: 'Other', urdu: 'متفرق', icon: 'ellipsis-horizontal-outline' },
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
              size={14}
              color={isSelected ? COLORS.textInverse : COLORS.charcoalMuted}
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
    gap: SPACING.xs + 2,
    paddingVertical: SPACING.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: COLORS.deepNavy,
    borderColor: COLORS.deepNavy,
  },
  pillInactive: {
    backgroundColor: COLORS.surfaceCard,
    borderColor: COLORS.surfaceBorder,
  },
  pillIcon: {
    marginRight: 5,
  },
  pillText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  pillTextActive: {
    color: COLORS.textInverse,
  },
  pillTextInactive: {
    color: COLORS.charcoal,
  },
  countBadge: {
    marginLeft: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
  },
  countBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  countBadgeInactive: {
    backgroundColor: COLORS.iceBlue,
  },
  countBadgeText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  countBadgeTextActive: {
    color: COLORS.textInverse,
  },
  countBadgeTextInactive: {
    color: COLORS.royalBlue,
  },
});
