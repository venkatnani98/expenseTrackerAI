import AsyncStorage from "@react-native-async-storage/async-storage";
import createContextHook from "@nkzw/create-context-hook";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_CATEGORIES } from "../constants/expense";
import type { ExpenseCategory, ExpenseItem, ExpenseSettings } from "../types/expense";
import { usePremium } from "../hooks/usePremium";

// ── Types ─────────────────────────────────────────────────────────────────

export interface BudgetSource {
  id: string;
  label: string;
  amount: number;
  addedAt: string;
}

interface ExpenseStoreData {
  budget: number;
  budgetSources: BudgetSource[];
  expenses: ExpenseItem[];
  settings: ExpenseSettings;
}

interface AddExpenseInput {
  amount: number;
  category: ExpenseCategory;
  note: string;
  locationLabel: string;
  date?: string;
}

interface UpdateExpenseInput {
  id: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
  locationLabel: string;
  date?: string;
}

// SyncTripInput is kept for backward compatibility with call sites
export interface SyncTripInput {
  country: string;
  travelLocation: string;
  visitPurpose: string;
  tripDays: number;
  tripStartDate: string;
  spendingMode: "save" | "balanced" | "enjoy";
  currency: string;
  budget: number;
}

interface ExpenseContextValue {
  activeTripId: string | null;

  budget: number;
  budgetSources: BudgetSource[];
  expenses: ExpenseItem[];
  totalSpent: number;
  remaining: number;
  isLoading: boolean;
  settings: ExpenseSettings;

  updateSettings: (partial: Partial<ExpenseSettings>) => void;

  /**
   * switchTrip — loads the given trip's isolated data from its own storage
   * key and replaces ALL in-memory state (expenses, budget, settings).
   * This is the only correct way to change the active trip.
   */
  switchTrip: (tripId: string, input: SyncTripInput) => Promise<void>;

  /**
   * clearTripData — deletes the storage key for a trip (call when deleting a trip).
   */
  clearTripData: (tripId: string) => Promise<void>;

  addCategory: (category: string) => void;
  updateCategory: (index: number, category: string) => void;
  removeCategory: (category: string) => void;

  addExpense: (input: AddExpenseInput) => boolean | undefined;
  updateExpense: (input: UpdateExpenseInput) => void;
  removeExpense: (id: string) => void;

  setBudget: (amount: number) => void;
  addBudgetSource: (source: Omit<BudgetSource, "id" | "addedAt">) => void;
  removeBudgetSource: (id: string) => void;
}

// ── Per-trip storage key ───────────────────────────────────────────────────
// Each trip gets its own key so expenses/budget are fully isolated.
const getTripKey = (tripId: string) =>
  `travel-expense-store-v6-trip-${tripId}`;

const FREE_DAILY_EXPENSE_LIMIT = 5;

// ── Default factories ──────────────────────────────────────────────────────

const getDefaultSettings = (): ExpenseSettings => ({
  travelLocation: "",
  country: "",
  currency: "",
  aiSuggestionsEnabled: true,
  categories: [...DEFAULT_CATEGORIES],
  visitPurpose: "",
  tripDays: 0,
  tripStartDate: "",
  spendingMode: "balanced",
});

const getDefaultData = (): ExpenseStoreData => ({
  budget: 0,
  budgetSources: [],
  expenses: [],
  settings: getDefaultSettings(),
});

// ── Sanitizers ────────────────────────────────────────────────────────────

const sanitizeSettings = (raw: unknown): ExpenseSettings => {
  const defaults = getDefaultSettings();
  if (typeof raw !== "object" || raw === null) return defaults;

  const maybe = raw as Partial<ExpenseSettings>;

  const categories = Array.isArray(maybe.categories)
    ? maybe.categories
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean)
    : [...DEFAULT_CATEGORIES];

  return {
    travelLocation:
      typeof maybe.travelLocation === "string" ? maybe.travelLocation : "",
    country:
      typeof maybe.country === "string" && maybe.country.trim().length > 0
        ? maybe.country
        : "",
    currency:
      typeof maybe.currency === "string" && maybe.currency.trim().length > 0
        ? maybe.currency.toUpperCase()
        : "",
    aiSuggestionsEnabled:
      typeof maybe.aiSuggestionsEnabled === "boolean"
        ? maybe.aiSuggestionsEnabled
        : true,
    categories: categories.length
      ? Array.from(new Set(categories))
      : [...DEFAULT_CATEGORIES],
    visitPurpose:
      typeof maybe.visitPurpose === "string" ? maybe.visitPurpose : "",
    tripDays: typeof maybe.tripDays === "number" ? maybe.tripDays : 0,
    tripStartDate:
      typeof maybe.tripStartDate === "string" ? maybe.tripStartDate : "",
    spendingMode:
      maybe.spendingMode === "save" ||
      maybe.spendingMode === "balanced" ||
      maybe.spendingMode === "enjoy"
        ? maybe.spendingMode
        : "balanced",
  };
};

/** Parse raw JSON from AsyncStorage into a validated ExpenseStoreData. */
const parseStoredData = (raw: string | null): ExpenseStoreData => {
  if (!raw) return getDefaultData();
  try {
    const parsed = JSON.parse(raw) as Partial<ExpenseStoreData>;

    let parsedSources: BudgetSource[] = Array.isArray(parsed.budgetSources)
      ? parsed.budgetSources
      : [];
    let parsedBudget =
      typeof parsed.budget === "number" ? parsed.budget : 0;

    // Legacy migration: bare `budget` number with no sources array
    if (parsedBudget > 0 && parsedSources.length === 0) {
      parsedSources = [
        {
          id: "legacy-init",
          label: "Initial budget",
          amount: parsedBudget,
          addedAt: new Date().toISOString(),
        },
      ];
    } else if (parsedSources.length > 0) {
      parsedBudget = parsedSources.reduce((sum, s) => sum + s.amount, 0);
    }

    return {
      budget: parsedBudget,
      budgetSources: parsedSources,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      settings: sanitizeSettings(parsed.settings),
    };
  } catch {
    return getDefaultData();
  }
};

// ── Store Hook ─────────────────────────────────────────────────────────────

export const [ExpenseProvider, useExpenseStore] =
  createContextHook<ExpenseContextValue>(() => {
    // ── Core state ──────────────────────────────────────────────────────────
    const [activeTripId, _setActiveTripId] = useState<string | null>(null);
    const [budget, setBudgetState] = useState(0);
    const [budgetSources, setBudgetSourcesState] = useState<BudgetSource[]>([]);
    const [expenses, setExpensesState] = useState<ExpenseItem[]>([]);
    const [settings, setSettingsState] = useState<ExpenseSettings>(
      getDefaultSettings(),
    );
    const [isLoading, setIsLoading] = useState(false);

    const { isPremium } = usePremium();

    /**
     * Keep a ref that always reflects the LATEST activeTripId so that
     * `persist` (which is a stable useCallback) can always write to the
     * correct per-trip key even if it's captured in an older closure.
     */
    const activeTripIdRef = useRef<string | null>(null);
    const setActiveTripId = useCallback((id: string | null) => {
      _setActiveTripId(id);
      activeTripIdRef.current = id;
    }, []);

    // ── Persist ─────────────────────────────────────────────────────────────
    /**
     * Writes the current data snapshot to the ACTIVE trip's storage key.
     * Using the ref (not the state) makes it safe inside any closure.
     */
    const persist = useCallback(
      (
        nextBudget: number,
        nextSources: BudgetSource[],
        nextExpenses: ExpenseItem[],
        nextSettings: ExpenseSettings,
      ) => {
        const tripId = activeTripIdRef.current;
        if (!tripId) return; // no active trip — nothing to save
        const data: ExpenseStoreData = {
          budget: nextBudget,
          budgetSources: nextSources,
          expenses: nextExpenses,
          settings: nextSettings,
        };
        AsyncStorage.setItem(getTripKey(tripId), JSON.stringify(data)).catch(
          () => {},
        );
      },
      [], // stable — uses ref internally
    );

    // ── switchTrip ───────────────────────────────────────────────────────────
    /**
     * THE KEY FIX.
     *
     * Loads the target trip's own storage slot (or starts fresh for a new
     * trip) and atomically replaces ALL in-memory state: expenses, budget,
     * budgetSources, and settings.  No data leaks between trips.
     */
    const switchTrip = useCallback(
      async (tripId: string, input: SyncTripInput) => {
        setIsLoading(true);

        // 1. Read this trip's isolated data (empty object for brand-new trips)
        const raw = await AsyncStorage.getItem(getTripKey(tripId)).catch(
          () => null,
        );
        const data = parseStoredData(raw);

        // 2. Apply / update the trip-level settings on top of stored settings
        const nextSettings: ExpenseSettings = {
          ...data.settings,
          country: input.country,
          travelLocation: input.travelLocation,
          visitPurpose: input.visitPurpose,
          tripDays: input.tripDays,
          tripStartDate: input.tripStartDate,
          spendingMode: input.spendingMode,
          currency: input.currency,
        };

        // 3. Only create an initial budget source if this trip has none yet
        let nextSources = data.budgetSources;
        if (input.budget > 0 && nextSources.length === 0) {
          nextSources = [
            {
              id: Date.now().toString(),
              label: "Initial budget",
              amount: input.budget,
              addedAt: new Date().toISOString(),
            },
          ];
        }
        const nextBudget = nextSources.reduce((sum, s) => sum + s.amount, 0);

        // 4. Atomically replace ALL in-memory state (ORDER MATTERS for ref)
        setActiveTripId(tripId); // updates ref immediately
        setBudgetState(nextBudget);
        setBudgetSourcesState(nextSources);
        setExpensesState(data.expenses);
        setSettingsState(nextSettings);
        setIsLoading(false);

        // 5. Persist updated settings back to this trip's slot
        await AsyncStorage.setItem(
          getTripKey(tripId),
          JSON.stringify({
            budget: nextBudget,
            budgetSources: nextSources,
            expenses: data.expenses,
            settings: nextSettings,
          }),
        ).catch(() => {});
      },
      [setActiveTripId],
    );

    // ── clearTripData ────────────────────────────────────────────────────────
    /**
     * Deletes a trip's storage slot.  Call this when the user deletes a trip.
     * If the deleted trip is currently active, resets in-memory state too.
     */
    const clearTripData = useCallback(
      async (tripId: string) => {
        await AsyncStorage.removeItem(getTripKey(tripId)).catch(() => {});
        if (activeTripIdRef.current === tripId) {
          setActiveTripId(null);
          setBudgetState(0);
          setBudgetSourcesState([]);
          setExpensesState([]);
          setSettingsState(getDefaultSettings());
        }
      },
      [setActiveTripId],
    );

    // ── Settings ──────────────────────────────────────────────────────────────
    const updateSettings = useCallback(
      (partial: Partial<ExpenseSettings>) => {
        const nextSettings: ExpenseSettings = { ...settings, ...partial };
        setSettingsState(nextSettings);
        persist(budget, budgetSources, expenses, nextSettings);
      },
      [budget, budgetSources, expenses, persist, settings],
    );

    // ── Budget actions ────────────────────────────────────────────────────────
    const setBudget = useCallback(
      (amount: number) => {
        const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
        const nextSources: BudgetSource[] =
          safe > 0
            ? [
                {
                  id: Date.now().toString(),
                  label: "Initial budget",
                  amount: safe,
                  addedAt: new Date().toISOString(),
                },
              ]
            : [];
        setBudgetState(safe);
        setBudgetSourcesState(nextSources);
        persist(safe, nextSources, expenses, settings);
      },
      [expenses, persist, settings],
    );

    const addBudgetSource = useCallback(
      (source: Omit<BudgetSource, "id" | "addedAt">) => {
        const newSource: BudgetSource = {
          ...source,
          id: Date.now().toString(),
          addedAt: new Date().toISOString(),
        };
        const nextSources = [...budgetSources, newSource];
        const nextBudget = nextSources.reduce((sum, s) => sum + s.amount, 0);
        setBudgetSourcesState(nextSources);
        setBudgetState(nextBudget);
        persist(nextBudget, nextSources, expenses, settings);
      },
      [budgetSources, expenses, settings, persist],
    );

    const removeBudgetSource = useCallback(
      (id: string) => {
        const nextSources = budgetSources.filter((s) => s.id !== id);
        const nextBudget = nextSources.reduce((sum, s) => sum + s.amount, 0);
        setBudgetSourcesState(nextSources);
        setBudgetState(nextBudget);
        persist(nextBudget, nextSources, expenses, settings);
      },
      [budgetSources, expenses, settings, persist],
    );

    // ── Category actions ──────────────────────────────────────────────────────
    const addCategory = useCallback(
      (category: string) => {
        const normalized = category.trim().toLowerCase();
        if (!normalized || settings.categories.includes(normalized)) return;
        updateSettings({ categories: [...settings.categories, normalized] });
      },
      [settings, updateSettings],
    );

    const updateCategory = useCallback(
      (index: number, category: string) => {
        const normalized = category.trim().toLowerCase();
        if (
          !normalized ||
          index < 0 ||
          index >= settings.categories.length
        )
          return;
        const duplicate = settings.categories.findIndex(
          (c) => c === normalized,
        );
        if (duplicate >= 0 && duplicate !== index) return;
        const next = settings.categories.map((c, i) =>
          i === index ? normalized : c,
        );
        updateSettings({ categories: next });
      },
      [settings, updateSettings],
    );

    const removeCategory = useCallback(
      (category: string) => {
        if (settings.categories.length <= 1) return;
        const nextCategories = settings.categories.filter(
          (c) => c !== category,
        );
        const fallback = nextCategories[0] ?? "other";
        const nextExpenses = expenses.map((expense) =>
          expense.category === category
            ? { ...expense, category: fallback }
            : expense,
        );
        setExpensesState(nextExpenses);
        updateSettings({ categories: nextCategories });
      },
      [expenses, settings, updateSettings],
    );

    // ── Expense actions ───────────────────────────────────────────────────────
    const addExpense = useCallback(
      (input: AddExpenseInput) => {
        // Daily limit guard
        if (!isPremium) {
          const todayStr = new Date().toDateString();
          const todayCount = expenses.filter(
            (e) =>
              new Date(e.date ?? e.createdAt).toDateString() === todayStr,
          ).length;
          if (todayCount >= FREE_DAILY_EXPENSE_LIMIT) return false;
        }

        const amount = Number.isFinite(input.amount)
          ? Math.max(0, input.amount)
          : 0;
        const fallback = settings.categories[0] ?? "other";
        const next: ExpenseItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          amount,
          category: settings.categories.includes(input.category)
            ? input.category
            : fallback,
          note: input.note.trim(),
          locationLabel: input.locationLabel.trim(),
          createdAt: new Date().toISOString(),
          date: input.date || new Date().toISOString(),
        };

        const nextExpenses = [next, ...expenses];
        setExpensesState(nextExpenses);
        persist(budget, budgetSources, nextExpenses, settings);
        return true;
      },
      [budget, budgetSources, expenses, isPremium, persist, settings],
    );

    const updateExpense = useCallback(
      (input: UpdateExpenseInput) => {
        const amount = Number.isFinite(input.amount)
          ? Math.max(0, input.amount)
          : 0;
        const fallback = settings.categories[0] ?? "other";
        const nextExpenses = expenses.map((expense) => {
          if (expense.id !== input.id) return expense;
          return {
            ...expense,
            amount,
            category: settings.categories.includes(input.category)
              ? input.category
              : fallback,
            note: input.note.trim(),
            locationLabel: input.locationLabel.trim(),
            date: input.date || expense.date,
          };
        });
        setExpensesState(nextExpenses);
        persist(budget, budgetSources, nextExpenses, settings);
      },
      [budget, budgetSources, expenses, persist, settings],
    );

    const removeExpense = useCallback(
      (id: string) => {
        const nextExpenses = expenses.filter((e) => e.id !== id);
        setExpensesState(nextExpenses);
        persist(budget, budgetSources, nextExpenses, settings);
      },
      [budget, budgetSources, expenses, persist, settings],
    );

    // ── Derived values ────────────────────────────────────────────────────────
    const totalSpent = useMemo(
      () => expenses.reduce((sum, e) => sum + e.amount, 0),
      [expenses],
    );
    const remaining = useMemo(
      () => Math.max(0, budget - totalSpent),
      [budget, totalSpent],
    );

    return {
      activeTripId,
      budget,
      budgetSources,
      expenses,
      totalSpent,
      remaining,
      isLoading,
      settings,

      updateSettings,
      switchTrip,
      clearTripData,

      setBudget,
      addBudgetSource,
      removeBudgetSource,

      addCategory,
      updateCategory,
      removeCategory,
      addExpense,
      updateExpense,
      removeExpense,
    };
  });