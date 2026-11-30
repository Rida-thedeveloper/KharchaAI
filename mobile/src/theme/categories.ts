import type { Ionicons } from '@expo/vector-icons';
import type { ExpenseCategory as UiCategory } from '../types';

type IconName = keyof typeof Ionicons.glyphMap;

export interface CategoryMeta {
  key: string;
  label: string;
  short: string;
  roman: string;
  urdu: string;
  icon: IconName;
  color: string;
  gradient: [string, string];
}

const META: Record<string, CategoryMeta> = {
  Groceries: { key: 'Groceries', label: 'Groceries', short: 'Groceries', roman: 'Rashan', urdu: 'راشن', icon: 'cart', color: '#9B7CF4', gradient: ['#9B7CF4', '#7F5EE3'] },
  Electricity: { key: 'Electricity', label: 'Electricity', short: 'Electricity', roman: 'Bijli', urdu: 'بجلی', icon: 'flash', color: '#E3A43C', gradient: ['#E3A43C', '#C98A22'] },
  Gas: { key: 'Gas', label: 'Sui Gas', short: 'Gas', roman: 'Gas', urdu: 'گیس', icon: 'flame', color: '#E07A5F', gradient: ['#E07A5F', '#C9634A'] },
  Water: { key: 'Water', label: 'Water', short: 'Water', roman: 'Paani', urdu: 'پانی', icon: 'water', color: '#4FA3E0', gradient: ['#4FA3E0', '#3A86C4'] },
  'Fuel & Transport': { key: 'Fuel & Transport', label: 'Fuel & Transport', short: 'Fuel', roman: 'Petrol', urdu: 'پٹرول', icon: 'car', color: '#34C38F', gradient: ['#34C38F', '#27A578'] },
  Education: { key: 'Education', label: 'Education', short: 'Education', roman: 'Taleem', urdu: 'تعلیم', icon: 'school', color: '#4FB0C6', gradient: ['#4FB0C6', '#3A95AA'] },
  Healthcare: { key: 'Healthcare', label: 'Healthcare', short: 'Health', roman: 'Dawai', urdu: 'دوا', icon: 'medkit', color: '#D46BA3', gradient: ['#D46BA3', '#B9538A'] },
  'Home Maintenance': { key: 'Home Maintenance', label: 'Home', short: 'Home', roman: 'Ghar', urdu: 'گھر', icon: 'hammer', color: '#C9A24A', gradient: ['#C9A24A', '#AE8834'] },
  Entertainment: { key: 'Entertainment', label: 'Leisure', short: 'Leisure', roman: 'Tafreeh', urdu: 'تفریح', icon: 'film', color: '#E07AA8', gradient: ['#E07AA8', '#C7608E'] },
  Other: { key: 'Other', label: 'Other', short: 'Other', roman: 'Mutafarriq', urdu: 'متفرق', icon: 'ellipsis-horizontal-circle', color: '#8A94A8', gradient: ['#8A94A8', '#6F7A90'] },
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
