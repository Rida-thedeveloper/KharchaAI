import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import { getCategoryMeta } from '../theme/categories';
import { SPACING } from '../theme/tokens';
import { Chip } from '../ui';
import { compactMoney, pick, type AppLanguage } from '../utils/format';

interface CategoryPillsProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  categoriesWithTotals?: { [key: string]: number };
  language?: AppLanguage;
}

export const CATEGORIES: { id: string; label: string; roman: string; urdu: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'All', roman: 'Sab', urdu: 'تمام', icon: 'apps' },
  ...(['groceries', 'electricity', 'gas', 'water', 'transport', 'healthcare', 'education', 'other'] as const).map((id) => {
    const meta = getCategoryMeta(id);
    return { id, label: meta.label, roman: meta.roman, urdu: meta.urdu, icon: meta.icon };
  }),
];

export const CategoryPills: React.FC<CategoryPillsProps> = ({ selectedCategory, onSelectCategory, categoriesWithTotals, language = 'roman_urdu' }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
    {CATEGORIES.map((category) => {
      const total = categoriesWithTotals?.[category.id];
      if (category.id !== 'all' && category.id !== selectedCategory && !total) return null;
      const color = category.id === 'all' ? undefined : getCategoryMeta(category.id).color;
      return (
        <Chip
          key={category.id}
          label={pick(language, category.roman, category.label, category.urdu)}
          icon={category.icon}
          color={color}
          selected={selectedCategory === category.id}
          onPress={() => onSelectCategory(category.id)}
          trailing={total ? compactMoney(total) : undefined}
        />
      );
    })}
  </ScrollView>
);

const styles = StyleSheet.create({
  scroll: {
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
});
