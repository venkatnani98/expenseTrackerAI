import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useExpenseStore } from "@/providers/expense-provider";
import type { AiSuggestion } from "@/types/expense";
import { generateTripInsights } from "@/utils/ai";
import { calculateTripIntelligence } from "@/utils/trip-intelligence";

/**
 * Produces a lightweight string fingerprint of the current expense list.
 * A change in any expense id, amount, category, or date will produce a new hash.
 */
function buildExpenseFingerprint(
  expenses: { id: string; amount: number; category: string; date: string }[]
): string {
  if (expenses.length === 0) return "empty";
  return expenses.map((e) => `${e.id}:${e.amount}:${e.category}:${e.date}`).join("|");
}

type Status = "idle" | "loading" | "success" | "error";

/**
 * useAiInsights
 *
 * - Fetches AI suggestions once per unique expense fingerprint.
 * - Caches the last result in memory so re-mounting the screen is instant.
 * - Exposes `refresh()` to force a new fetch regardless of fingerprint.
 */

// Module-level cache so both Dashboard and Insights share the same data
// without needing a context or store update.
const cache: {
  fingerprint: string | null;
  suggestions: AiSuggestion[];
} = { fingerprint: null, suggestions: [] };

export function useAiInsights() {
  const { expenses, budget, totalSpent, settings } = useExpenseStore();

  const [suggestions, setSuggestions] = useState<AiSuggestion[]>(cache.suggestions);
  const [status, setStatus] = useState<Status>(
    cache.suggestions.length > 0 ? "success" : "idle"
  );

  // Stable fingerprint derived from expenses
  const fingerprint = useMemo(
    () => buildExpenseFingerprint(expenses),
    [expenses]
  );

  // Track whether a forced refresh was requested
  const forceRefreshRef = useRef(false);

  const tripIntel = useMemo(
    () =>
      calculateTripIntelligence({
        budget,
        tripDays: settings.tripDays,
        tripStartDate: settings.tripStartDate,
        spendingMode: settings.spendingMode,
        expenses,
      }),
    [budget, settings.tripDays, settings.tripStartDate, settings.spendingMode, expenses]
  );

  const latestLocationLabel =
    expenses[0]?.locationLabel ?? (settings.travelLocation.trim() || "Current area");

  const fetchInsights = useCallback(
    async (force = false) => {
      // Skip if: AI is disabled, budget not set, no expenses, and not forced
      if (!settings.aiSuggestionsEnabled || budget <= 0 || expenses.length === 0) {
        return;
      }

      // Skip if fingerprint hasn't changed and this isn't a forced refresh
      if (!force && cache.fingerprint === fingerprint) {
        // Already up-to-date — make sure local state reflects cache
        if (cache.suggestions.length > 0) {
          setSuggestions(cache.suggestions);
          setStatus("success");
        }
        return;
      }

      setStatus("loading");

      try {
        const result = await generateTripInsights({
          budget,
          totalSpent,
          locationLabel: latestLocationLabel,
          expenses,
          country: settings.country,
          visitPurpose: settings.visitPurpose,
          tripDays: settings.tripDays,
          tripStartDate: settings.tripStartDate,
          spendingMode: settings.spendingMode,
          tripIntel,
        });

        cache.fingerprint = fingerprint;
        cache.suggestions = result;

        setSuggestions(result);
        setStatus("success");
      } catch {
        setStatus("error");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      fingerprint,
      budget,
      totalSpent,
      latestLocationLabel,
      settings.aiSuggestionsEnabled,
      settings.country,
      settings.visitPurpose,
      settings.tripDays,
      settings.tripStartDate,
      settings.spendingMode,
      tripIntel,
    ]
  );

  // Auto-fetch when fingerprint changes (or on first mount)
  useEffect(() => {
    if (forceRefreshRef.current) {
      forceRefreshRef.current = false;
      return; // handled by the manual refresh call already
    }
    fetchInsights(false);
  }, [fetchInsights]);

  /** Force a fresh API call regardless of whether expenses changed. */
  const refresh = useCallback(() => {
    forceRefreshRef.current = true;
    fetchInsights(true);
  }, [fetchInsights]);

  return {
    suggestions,
    isLoading: status === "loading",
    isError: status === "error",
    isEnabled: settings.aiSuggestionsEnabled,
    refresh,
  };
}