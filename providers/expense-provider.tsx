import AsyncStorage from "@react-native-async-storage/async-storage";
import createContextHook from "@nkzw/create-context-hook";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import { DEFAULT_CATEGORIES } from "@/constants/expense";
import type { ExpenseCategory, ExpenseItem, ExpenseSettings } from "@/types/expense";

interface ExpenseStoreData {
  budget: number;
  expenses: ExpenseItem[];
  settings: ExpenseSettings;
}

interface AddExpenseInput {
  amount: number;
  category: ExpenseCategory;
  note: string;
  locationLabel: string;
}

interface UpdateExpenseInput {
  id: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
  locationLabel: string;
}

interface ExpenseContextValue {
  budget: number;
  expenses: ExpenseItem[];
  totalSpent: number;
  remaining: number;
  isLoading: boolean;
  settings: ExpenseSettings;
  setBudget: (amount: number) => void;
  setTravelLocation: (location: string) => void;
  setCountry: (country: string) => void;
  setCurrency: (currency: string) => void;
  setAiSuggestionsEnabled: (enabled: boolean) => void;
  addCategory: (category: string) => void;
  updateCategory: (index: number, category: string) => void;
  removeCategory: (category: string) => void;
  addExpense: (input: AddExpenseInput) => void;
  updateExpense: (input: UpdateExpenseInput) => void;
  removeExpense: (id: string) => void;
}

const STORAGE_KEY = "travel-expense-store-v2";

const getDefaultSettings = (): ExpenseSettings => ({
  travelLocation: "",
  country: "US",
  currency: "USD",
  aiSuggestionsEnabled: true,
  categories: [...DEFAULT_CATEGORIES],
});

const getDefaultData = (): ExpenseStoreData => ({
  budget: 0,
  expenses: [],
  settings: getDefaultSettings(),
});

const sanitizeSettings = (raw: unknown): ExpenseSettings => {
  const defaults = getDefaultSettings();
  if (typeof raw !== "object" || raw === null) {
    return defaults;
  }

  const maybeSettings = raw as Partial<ExpenseSettings>;
  const travelLocation = typeof maybeSettings.travelLocation === "string" ? maybeSettings.travelLocation : "";
  const country = typeof maybeSettings.country === "string" && maybeSettings.country.length > 0 ? maybeSettings.country : "US";
  const currency = typeof maybeSettings.currency === "string" && maybeSettings.currency.length > 0 ? maybeSettings.currency : "USD";
  const aiSuggestionsEnabled =
    typeof maybeSettings.aiSuggestionsEnabled === "boolean" ? maybeSettings.aiSuggestionsEnabled : true;
  const categories = Array.isArray(maybeSettings.categories)
    ? maybeSettings.categories
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 0)
    : [...DEFAULT_CATEGORIES];

  return {
    travelLocation,
    country,
    currency: currency.toUpperCase(),
    aiSuggestionsEnabled,
    categories: categories.length > 0 ? Array.from(new Set(categories)) : [...DEFAULT_CATEGORIES],
  };
};

export const [ExpenseProvider, useExpenseStore] = createContextHook<ExpenseContextValue>(() => {
  const [budget, setBudgetState] = useState<number>(0);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [settings, setSettings] = useState<ExpenseSettings>(getDefaultSettings());

  const loadQuery = useQuery<ExpenseStoreData>({
    queryKey: ["expense-store"],
    queryFn: async () => {
      console.log("[ExpenseStore] loading persisted data");
      const rawData = await AsyncStorage.getItem(STORAGE_KEY);
      if (!rawData) {
        const legacyRaw = await AsyncStorage.getItem("travel-expense-store-v1");
        if (!legacyRaw) {
          return getDefaultData();
        }

        const legacyParsed: unknown = JSON.parse(legacyRaw);
        if (typeof legacyParsed !== "object" || legacyParsed === null) {
          return getDefaultData();
        }

        const legacyData = legacyParsed as { budget?: unknown; expenses?: unknown };
        return {
          budget: typeof legacyData.budget === "number" ? legacyData.budget : 0,
          expenses: Array.isArray(legacyData.expenses) ? (legacyData.expenses as ExpenseItem[]) : [],
          settings: getDefaultSettings(),
        };
      }

      const parsed: unknown = JSON.parse(rawData);
      if (typeof parsed !== "object" || parsed === null) {
        return getDefaultData();
      }

      const maybeData = parsed as Partial<ExpenseStoreData>;
      return {
        budget: typeof maybeData.budget === "number" ? maybeData.budget : 0,
        expenses: Array.isArray(maybeData.expenses) ? maybeData.expenses : [],
        settings: sanitizeSettings(maybeData.settings),
      };
    },
  });

  const { mutate: persistStore } = useMutation({
    mutationFn: async (data: ExpenseStoreData) => {
      console.log("[ExpenseStore] persisting data", data);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return data;
    },
  });

  useEffect(() => {
    if (loadQuery.data) {
      setBudgetState(loadQuery.data.budget);
      setExpenses(loadQuery.data.expenses);
      setSettings(loadQuery.data.settings);
    }
  }, [loadQuery.data]);

  const persist = useCallback(
    (nextBudget: number, nextExpenses: ExpenseItem[], nextSettings: ExpenseSettings) => {
      persistStore({ budget: nextBudget, expenses: nextExpenses, settings: nextSettings });
    },
    [persistStore],
  );

  const setBudget = useCallback(
    (amount: number) => {
      const sanitizedAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
      setBudgetState(sanitizedAmount);
      persist(sanitizedAmount, expenses, settings);
    },
    [expenses, persist, settings],
  );

  const setTravelLocation = useCallback(
    (location: string) => {
      const nextSettings: ExpenseSettings = { ...settings, travelLocation: location.trim() };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const setCountry = useCallback(
    (country: string) => {
      const nextSettings: ExpenseSettings = { ...settings, country: country.trim().toUpperCase() || "US" };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const setCurrency = useCallback(
    (currency: string) => {
      const nextSettings: ExpenseSettings = { ...settings, currency: currency.toUpperCase().trim() || "USD" };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const setAiSuggestionsEnabled = useCallback(
    (enabled: boolean) => {
      const nextSettings: ExpenseSettings = { ...settings, aiSuggestionsEnabled: enabled };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const addCategory = useCallback(
    (category: string) => {
      const normalized = category.trim().toLowerCase();
      if (!normalized) {
        return;
      }
      if (settings.categories.includes(normalized)) {
        return;
      }
      const nextSettings: ExpenseSettings = {
        ...settings,
        categories: [...settings.categories, normalized],
      };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const updateCategory = useCallback(
    (index: number, category: string) => {
      const normalized = category.trim().toLowerCase();
      if (!normalized || index < 0 || index >= settings.categories.length) {
        return;
      }
      const duplicateIndex = settings.categories.findIndex((item) => item === normalized);
      if (duplicateIndex >= 0 && duplicateIndex !== index) {
        return;
      }
      const nextCategories = settings.categories.map((item, itemIndex) => (itemIndex === index ? normalized : item));
      const nextSettings: ExpenseSettings = { ...settings, categories: nextCategories };
      setSettings(nextSettings);
      persist(budget, expenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const removeCategory = useCallback(
    (category: string) => {
      if (settings.categories.length <= 1) {
        return;
      }
      const nextCategories = settings.categories.filter((item) => item !== category);
      if (nextCategories.length === settings.categories.length) {
        return;
      }
      const fallbackCategory = nextCategories[0] ?? "other";
      const nextExpenses = expenses.map((expense) => {
        if (expense.category === category) {
          return { ...expense, category: fallbackCategory };
        }
        return expense;
      });
      const nextSettings: ExpenseSettings = { ...settings, categories: nextCategories };
      setSettings(nextSettings);
      setExpenses(nextExpenses);
      persist(budget, nextExpenses, nextSettings);
    },
    [budget, expenses, persist, settings],
  );

  const addExpense = useCallback(
    (input: AddExpenseInput) => {
      const sanitizedAmount = Number.isFinite(input.amount) ? Math.max(0, input.amount) : 0;
      const fallbackCategory = settings.categories[0] ?? "other";
      const next: ExpenseItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        amount: sanitizedAmount,
        category: settings.categories.includes(input.category) ? input.category : fallbackCategory,
        note: input.note.trim(),
        locationLabel: input.locationLabel.trim(),
        createdAt: new Date().toISOString(),
      };
      const nextExpenses = [next, ...expenses];
      setExpenses(nextExpenses);
      persist(budget, nextExpenses, settings);
    },
    [budget, expenses, persist, settings],
  );

  const updateExpense = useCallback(
    (input: UpdateExpenseInput) => {
      const sanitizedAmount = Number.isFinite(input.amount) ? Math.max(0, input.amount) : 0;
      const fallbackCategory = settings.categories[0] ?? "other";
      const nextExpenses = expenses.map((expense) => {
        if (expense.id !== input.id) {
          return expense;
        }

        return {
          ...expense,
          amount: sanitizedAmount,
          category: settings.categories.includes(input.category) ? input.category : fallbackCategory,
          note: input.note.trim(),
          locationLabel: input.locationLabel.trim(),
        };
      });
      setExpenses(nextExpenses);
      persist(budget, nextExpenses, settings);
    },
    [budget, expenses, persist, settings],
  );

  const removeExpense = useCallback(
    (id: string) => {
      const nextExpenses = expenses.filter((expense) => expense.id !== id);
      setExpenses(nextExpenses);
      persist(budget, nextExpenses, settings);
    },
    [budget, expenses, persist, settings],
  );

  const totalSpent = useMemo<number>(() => expenses.reduce((sum, expense) => sum + expense.amount, 0), [expenses]);
  const remaining = useMemo<number>(() => Math.max(0, budget - totalSpent), [budget, totalSpent]);

  return {
    budget,
    expenses,
    totalSpent,
    remaining,
    isLoading: loadQuery.isLoading,
    settings,
    setBudget,
    setTravelLocation,
    setCountry,
    setCurrency,
    setAiSuggestionsEnabled,
    addCategory,
    updateCategory,
    removeCategory,
    addExpense,
    updateExpense,
    removeExpense,
  };
});
