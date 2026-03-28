export type ExpenseCategory = string;

export interface ExpenseSettings {
  travelLocation: string;
  country: string;
  currency: string;
  aiSuggestionsEnabled: boolean;
  categories: ExpenseCategory[];
  visitPurpose: string;
  tripDays: number;
  tripStartDate: string;
  spendingMode: "save" | "balanced" | "enjoy";
}

export interface ExpenseItem {
  id: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
  locationLabel: string;
  createdAt: string;
  date: string;
}

export interface AiSuggestion {
  id: string;
  title: string;
  description: string;
  priority: "save_now" | "good_option" | "watch";
}