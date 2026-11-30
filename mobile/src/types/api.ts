/** API contracts mirrored from the FastAPI response/request models. */

export type ExpenseCategory =
  | 'Groceries'
  | 'Electricity'
  | 'Gas'
  | 'Water'
  | 'Fuel & Transport'
  | 'Education'
  | 'Healthcare'
  | 'Home Maintenance'
  | 'Entertainment'
  | 'Other';

export type PaymentMethod =
  | 'Cash'
  | 'JazzCash'
  | 'Easypaisa'
  | 'Bank Transfer'
  | 'Card'
  | 'Other';

export type ExpenseSource = 'manual' | 'receipt' | 'voice';

export interface ExpenseItem {
  name: string;
  quantity: number;
  unit: string;
  price: number;
  price_paisa: number | null;
}

export interface Expense {
  title: string;
  amount: number;
  amount_paisa: number | null;
  currency: string;
  category: ExpenseCategory;
  merchant: string | null;
  payment_method: PaymentMethod;
  expense_date: string;
  source: ExpenseSource;
  upload_id: string | null;
  notes: string | null;
  expense_id: string;
  user_id: string;
  items: ExpenseItem[];
  created_at: string;
  updated_at: string;
}

/** POST /api/v1/expenses request. Backend replaces user_id with the verified token identity. */
export interface ExpenseCreate {
  title: string;
  amount: number;
  user_id: string;
  amount_paisa?: number | null;
  currency?: string;
  category?: ExpenseCategory;
  merchant?: string | null;
  payment_method?: PaymentMethod;
  expense_date?: string;
  source?: ExpenseSource;
  upload_id?: string | null;
  notes?: string | null;
  items?: ExpenseItem[];
}

export interface Budget {
  category: string;
  monthly_limit: number;
  monthly_limit_paisa: number | null;
  currency: string;
  month: number;
  year: number;
  budget_id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

/** POST /api/v1/budgets request; the backend replaces user_id from the verified token. */
export interface BudgetCreate {
  user_id: string;
  category: ExpenseCategory;
  monthly_limit: number;
  currency?: string;
  month: number;
  year: number;
}

/** PATCH /api/v1/budgets/{budget_id} request. */
export interface BudgetUpdate {
  monthly_limit?: number;
  category?: ExpenseCategory;
}

export interface MonthlyExpenseCategoryBreakdown {
  amount_paisa: number;
  amount_pkr: number;
  transaction_count: number;
  percentage_of_total: number;
}

export interface MonthlyExpenseTopCategory {
  category: string;
  amount_paisa: number;
  amount_pkr: number;
  percentage_of_total: number;
}

export interface MonthlyExpenseTopMerchant {
  merchant: string;
  amount_paisa: number;
  amount_pkr: number;
}

export type ComparisonStatus = 'new_spending' | 'unchanged' | 'increased' | 'decreased';

export interface MonthlyExpenseCategoryComparison {
  category: string;
  current_paisa: number;
  current_pkr: number;
  previous_paisa: number;
  previous_pkr: number;
  difference_paisa: number;
  difference_pkr: number;
  percentage_change: number | null;
  comparison_status: ComparisonStatus;
}

export interface MonthlyExpenseComparison {
  user_id: string;
  current_period: { year: number; month: number };
  previous_period: { year: number; month: number };
  current_total_paisa: number;
  current_total_pkr: number;
  previous_total_paisa: number;
  previous_total_pkr: number;
  difference_paisa: number;
  difference_pkr: number;
  percentage_change: number | null;
  comparison_status: ComparisonStatus;
  category_comparison: MonthlyExpenseCategoryComparison[];
}

export interface MonthlyExpenseSummary {
  user_id: string;
  year: number;
  month: number;
  total_transactions: number;
  total_expense_paisa: number;
  total_expense_pkr: number;
  average_transaction_paisa: number;
  average_transaction_pkr: number;
  category_breakdown: Record<string, MonthlyExpenseCategoryBreakdown>;
  top_categories: MonthlyExpenseTopCategory[];
  top_merchants: MonthlyExpenseTopMerchant[];
  month_over_month_comparison?: MonthlyExpenseComparison;
}

export type BudgetHealthStatus =
  | 'on_track'
  | 'pacing_fast'
  | 'near_limit'
  | 'exceeded'
  | 'no_budget'
  | 'zero_limit';

export interface BudgetCategoryStatus {
  category: string | null;
  budget_id: string | null;
  limit_paisa: number;
  limit_pkr: number;
  spent_paisa: number;
  spent_pkr: number;
  remaining_paisa: number;
  remaining_pkr: number;
  utilization_percentage: number;
  elapsed_month_percentage: number;
  status: BudgetHealthStatus;
  is_overspent: boolean;
  pacing_alert: boolean;
  warning_message: string | null;
}

export interface BudgetStatus {
  user_id: string;
  period: { year: number; month: number };
  total_budget_paisa: number;
  total_budget_pkr: number;
  total_spent_paisa: number;
  total_spent_pkr: number;
  total_remaining_paisa: number;
  total_remaining_pkr: number;
  overall_utilization_percentage: number;
  overall_status: BudgetHealthStatus;
  categories_monitored: number;
  overspent_count: number;
  pacing_alert_count: number;
  category_details: BudgetCategoryStatus[];
  overspent_categories: BudgetCategoryStatus[];
  pacing_alerts: BudgetCategoryStatus[];
}

export interface AgentQueryRequest {
  prompt: string;
}

export interface AgentQueryResponse {
  status: 'success' | 'error';
  user_id: string;
  prompt: string;
  answer: string;
  tools_used: string[];
  error: string | null;
}

export interface SpendingAnomaly {
  expense_id: string;
  title: string;
  category: string;
  anomaly_type: 'outlier_transaction' | 'category_spike' | 'utility_surge';
  severity: 'low' | 'medium' | 'high' | 'critical';
  amount_paisa: number;
  amount_pkr: number;
  category_median_paisa: number;
  category_median_pkr: number;
  upper_fence_paisa: number;
  upper_fence_pkr: number;
  percentage_above_median: number;
  date: string;
  explanation: string;
}

export interface InsufficientHistoryCategory {
  category: string;
  sample_count: number;
  required_samples: number;
  reason: string;
}

export interface AnomalyReport {
  total_evaluated: number;
  anomalies_detected: number;
  anomalies: SpendingAnomaly[];
  insufficient_history_categories: InsufficientHistoryCategory[];
}

export interface ReceiptUploadResponse {
  upload_id: string;
  storage_ref: string;
  original_filename: string;
  content_type: string;
  file_size_bytes: number;
  upload_timestamp: string;
  status: string;
  message: string;
}
