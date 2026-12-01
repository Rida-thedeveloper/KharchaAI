export type ExpenseCategory =
  | 'groceries'
  | 'electricity'
  | 'gas'
  | 'water'
  | 'transport'
  | 'healthcare'
  | 'education'
  | 'other';

export interface Transaction {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  /** ISO timestamp of the expense, used for date maths and friendly labels. */
  isoDate?: string;
  time?: string;
  source: 'receipt' | 'voice' | 'bill' | 'manual';
  merchant?: string;
  notes?: string;
  isUnusual?: boolean;
}

export interface GroceryItem {
  id: string;
  name: string;
  urduName?: string;
  quantity: string;
  estimatedPrice: number;
  isEssential: boolean;
  checked: boolean;
  category: string;
}

export interface AIInsight {
  id: string;
  type: 'alert' | 'saving' | 'trend' | 'info';
  title: string;
  description: string;
  urduTranslation?: string;
  actionText?: string;
  impactAmount?: number;
  date: string;
}

export interface SpendingComparison {
  category: ExpenseCategory;
  categoryLabel: string;
  currentMonth: number;
  previousMonth: number;
  percentageChange: number;
}
