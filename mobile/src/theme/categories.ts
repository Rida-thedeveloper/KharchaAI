import type { Ionicons } from '@expo/vector-icons';
import type { ExpenseCategory as UiCategory } from '../types';

type IconName = keyof typeof Ionicons.glyphMap;

export interface CategoryMeta {
  key: string;
  label: string;
  roman: string;
  urdu: string;
  icon: IconName;
  color: string;
  gradient: [string, string];
}

const META: Record<string, CategoryMeta> = {
  Groceries: { key: 'Groceries', label: 'Groceries', roman: 'Rashan', urdu: 'راشن', icon: 'cart', color: '#8B6CFF', gradient: ['#9C7BFF', '#6A45FF'] },
  Electricity: { key: 'Electricity', label: 'Electricity', roman: 'Bijli', urdu: 'بجلی', icon: 'flash', color: '#FFB84D', gradient: ['#FFD166', '#FF9F43'] },
  Gas: { key: 'Gas', label: 'Sui Gas', roman: 'Gas', urdu: 'گیس', icon: 'flame', color: '#FF7A59', gradient: ['#FF9A6B', '#FF5C5C'] },
  Water: { key: 'Water', label: 'Water', roman: 'Paani', urdu: 'پانی', icon: 'water', color: '#4CC9F0', gradient: ['#5EDBFF', '#3A8DFF'] },
  'Fuel & Transport': { key: 'Fuel & Transport', label: 'Fuel & Transport', roman: 'Petrol', urdu: 'پٹرول', icon: 'car-sport', color: '#2EE6A6', gradient: ['#3CF0B4', '#12B8C8'] },
  Education: { key: 'Education', label: 'Education', roman: 'Taleem', urdu: 'تعلیم', icon: 'school', color: '#A78BFA', gradient: ['#C4B5FD', '#8B5CF6'] },
  Healthcare: { key: 'Healthcare', label: 'Healthcare', roman: 'Dawai', urdu: 'دوا', icon: 'medkit', color: '#FF7AC6', gradient: ['#FF9AD5', '#F0479E'] },
  'Home Maintenance': { key: 'Home Maintenance', label: 'Home', roman: 'Ghar', urdu: 'گھر', icon: 'hammer', color: '#F59E0B', gradient: ['#FBBF24', '#D97706'] },
  Entertainment: { key: 'Entertainment', label: 'Fun', roman: 'Tafreeh', urdu: 'تفریح', icon: 'game-controller', color: '#F472B6', gradient: ['#F9A8D4', '#EC4899'] },
  Other: { key: 'Other', label: 'Other', roman: 'Mutafarriq', urdu: 'متفرق', icon: 'sparkles', color: '#94A3B8', gradient: ['#B4C0D3', '#7C8AA5'] },
};

const UI_TO_API: Record<UiCategory, string> = {
  groceries: 'Groceries',
  electricity: 'Electricity',
  gas: 'Gas',
  water: 'Water',
  transport: 'Fuel & Transport',
  healthcare: 'Healthcare',
  education: 'Education',
  other: 'Other',
};

/** Look up display metadata for an API category name or a UI category id. */
export function getCategoryMeta(category: string | null | undefined): CategoryMeta {
  if (!category) return META.Other;
  if (META[category]) return META[category];
  const fromUi = UI_TO_API[category as UiCategory];
  return (fromUi && META[fromUi]) || META.Other;
}

export const ALL_API_CATEGORIES = Object.keys(META);
