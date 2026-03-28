import type { ExpenseCategory } from '../types/expense';

export const DEFAULT_CATEGORIES: ExpenseCategory[] = [
  'food', 'transport', 'stay', 'activity', 'shopping', 'other',
];

export const CATEGORY_LABELS: Record<string, string> = {
  food: 'Food',
  transport: 'Transport',
  stay: 'Stay',
  activity: 'Activity',
  shopping: 'Shopping',
  other: 'Other',
};

// Now stores Feather icon name strings instead of lucide components
export const CATEGORY_ICONS: Record<string, string> = {
  food: 'coffee',
  transport: 'truck',
  stay: 'home',
  activity: 'dollar-sign',
  shopping: 'shopping-bag',
  other: 'grid',
};

export type CountryCurrency = {
  country: string;
  code: string;
  currency: string;
  symbol: string;
};

export const COUNTRY_CURRENCY_OPTIONS: CountryCurrency[] = [
  { country: 'United Arab Emirates', code: 'AE', currency: 'AED', symbol: 'د.إ' },
  { country: 'India',                code: 'IN', currency: 'INR', symbol: '₹'   },
  { country: 'United States',        code: 'US', currency: 'USD', symbol: '$'   },
  { country: 'United Kingdom',       code: 'GB', currency: 'GBP', symbol: '£'   },
  { country: 'European Union',       code: 'EU', currency: 'EUR', symbol: '€'   },
  { country: 'Japan',                code: 'JP', currency: 'JPY', symbol: '¥'   },
  { country: 'Thailand',             code: 'TH', currency: 'THB', symbol: '฿'   },
  { country: 'Australia',            code: 'AU', currency: 'AUD', symbol: 'A$'  },
  { country: 'Canada',               code: 'CA', currency: 'CAD', symbol: 'C$'  },
  { country: 'China',                code: 'CN', currency: 'CNY', symbol: '¥'   },
];

export const getCurrencyByCountry = (countryCode: string): string | null => {
  const found = COUNTRY_CURRENCY_OPTIONS.find(c => c.code === countryCode);
  return found ? found.currency : null;
};

export const getCountryLabel = (countryCode: string): string => {
  const found = COUNTRY_CURRENCY_OPTIONS.find(c => c.code === countryCode);
  return found ? found.country : countryCode;
};

export const formatCategoryLabel = (category: string): string => {
  const rawLabel = CATEGORY_LABELS[category] ?? category;
  return rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
};

export const formatCurrency = (amount: number, currencyCode?: string): string => {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const currency = currencyCode?.length === 3 ? currencyCode : 'USD';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(safeAmount);
  } catch {
    const symbol = COUNTRY_CURRENCY_OPTIONS.find(c => c.currency === currency)?.symbol ?? currency;
    return `${symbol}${safeAmount.toFixed(2)}`;
  }
};

export const THEME = {
  bg:         '#07111F',
  card:       '#0D1A2A',
  cardSoft:   '#12243A',
  text:       '#EAF2FF',
  textMuted:  '#9CB0CB',
  accent:     '#18D4A7',
  accentBlue: '#3E8CFF',
  danger:     '#FF6B6B',
  warning:    '#F7B955',
};