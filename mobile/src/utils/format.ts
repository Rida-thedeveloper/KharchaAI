export type AppLanguage = 'roman_urdu' | 'english' | 'urdu';

/** "Rs 12,450" — grouped with the Pakistani locale where available. */
export const money = (amount: number, decimals = 0) => {
  const value = Number.isFinite(amount) ? amount : 0;
  const fixed = value.toFixed(decimals);
  const [whole, fraction] = fixed.split('.');
  const negative = whole.startsWith('-');
  const digits = negative ? whole.slice(1) : whole;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}Rs ${grouped}${decimals ? `.${fraction}` : ''}`;
};

/** "Rs 12.4k", "Rs 1.2M" for tight spaces. */
export const compactMoney = (amount: number) => {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `Rs ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `Rs ${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `Rs ${Math.round(amount)}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Parse an ISO date (or legacy locale string) into a Date, or null. */
export const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/** "Today", "Kal", "28 Nov". */
export const friendlyDate = (value?: string | null, language: AppLanguage = 'roman_urdu') => {
  const date = parseDate(value);
  if (!date) return value ?? '';
  const diffDays = Math.round((startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / 86_400_000);
  if (diffDays === 0) return language === 'urdu' ? 'آج' : language === 'english' ? 'Today' : 'Aaj';
  if (diffDays === 1) return language === 'urdu' ? 'کل' : language === 'english' ? 'Yesterday' : 'Kal';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
};

export const greeting = (language: AppLanguage) => {
  const hour = new Date().getHours();
  if (language === 'english') {
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }
  if (language === 'urdu') {
    if (hour < 12) return 'صبح بخیر';
    if (hour < 17) return 'السلام علیکم';
    return 'شام بخیر';
  }
  if (hour < 12) return 'Subah bakhair';
  if (hour < 17) return 'Assalam o Alaikum';
  return 'Shaam bakhair';
};

export const daysLeftInMonth = () => {
  const now = new Date();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return last - now.getDate();
};

/** Consecutive days (ending today or yesterday) that have at least one logged expense. */
export const loggingStreak = (isoDates: Array<string | undefined>) => {
  const days = new Set(
    isoDates
      .map((value) => parseDate(value))
      .filter((date): date is Date => !!date)
      .map((date) => startOfDay(date).getTime()),
  );
  let cursor = startOfDay(new Date()).getTime();
  if (!days.has(cursor)) cursor -= 86_400_000;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 86_400_000;
  }
  return streak;
};

export const pick = <T,>(language: AppLanguage, roman: T, english: T, urdu: T): T =>
  language === 'urdu' ? urdu : language === 'english' ? english : roman;
