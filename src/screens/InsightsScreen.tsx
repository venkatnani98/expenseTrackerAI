import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

// import { BannerAdFooter } from "../components/BannerAdFooter";
import { formatCategoryLabel, formatCurrency, THEME } from "../constants/expense";
import { useAiInsights } from "../hooks/useAiInsights";
import { useExpenseStore } from "../providers/expense-provider";
import { calculateTripIntelligence } from "../utils/trip-intelligence";

export function InsightsScreen() {
  const { expenses, budget, settings } = useExpenseStore();

  /* ---------------- CATEGORY TOTALS ---------------- */

  const categoryTotals = useMemo<Record<string, number>>(() => {
    const base = settings.categories.reduce<Record<string, number>>((acc, category) => {
      acc[category] = 0;
      return acc;
    }, {});

    expenses.forEach((expense) => {
      const current = base[expense.category] ?? 0;
      base[expense.category] = current + expense.amount;
    });

    return base;
  }, [expenses, settings.categories]);

  const topCategory = useMemo(() => {
    const entries = Object.entries(categoryTotals) as [string, number][];
    return entries.sort((a, b) => b[1] - a[1])[0];
  }, [categoryTotals]);

  /* ---------------- TRIP INTELLIGENCE ---------------- */

  const tripIntel = useMemo(() =>
    calculateTripIntelligence({
      budget,
      tripDays: settings.tripDays,
      tripStartDate: settings.tripStartDate,
      expenses,
      spendingMode: settings.spendingMode,
    }),
    [budget, settings.tripDays, settings.tripStartDate, settings.spendingMode, expenses]
  );

  /* ---------------- AI INSIGHTS (shared cache with Dashboard) ------------ */

  const { suggestions, isLoading, isError, isEnabled, refresh } = useAiInsights();

  return (
    <View style={styles.root} testID="insights-screen">

      <ScrollView contentContainerStyle={styles.content}>

        {/* SPENDING ALERT */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Overspending alert</Text>
          <Text style={styles.cardBody}>
            {topCategory && topCategory[1] > 0
              ? `You are spending the most on ${formatCategoryLabel(topCategory[0])}.`
              : "Add expenses to unlock overspending alerts."}
          </Text>
        </View>

        {/* TRIP INTELLIGENCE */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Trip Intelligence</Text>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Days Remaining</Text>
            <Text style={styles.rowValue}>{tripIntel.daysRemaining}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Daily Target</Text>
            <Text style={styles.rowValue}>
              {formatCurrency(tripIntel.idealDailyBudget, settings.currency)}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Actual Daily Spend</Text>
            <Text style={styles.rowValue}>
              {formatCurrency(tripIntel.actualDailySpend, settings.currency)}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Risk Level</Text>
            <Text style={styles.rowValue}>{tripIntel.riskLevel}</Text>
          </View>
        </View>

        {/* CATEGORY BREAKDOWN */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Category breakdown</Text>

          {Object.keys(categoryTotals).map((key) => (
            <View key={key} style={styles.row}>
              <Text style={styles.rowLabel}>{formatCategoryLabel(key)}</Text>
              <Text style={styles.rowValue}>
                {formatCurrency(categoryTotals[key] ?? 0, settings.currency)}
              </Text>
            </View>
          ))}
        </View>

        {/* AI ADVISOR */}
        <View style={styles.card}>

          {/* Header row with title + refresh button */}
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>AI Travel Advisor</Text>

            {isEnabled && expenses.length > 0 && !isLoading && (
              <Pressable
                onPress={refresh}
                style={styles.refreshBtn}
                testID="insights-ai-refresh"
              >
                <Text style={styles.refreshBtnText}>↻ Refresh</Text>
              </Pressable>
            )}
          </View>

          {!isEnabled && (
            <Text style={styles.cardBody}>
              AI suggestions are turned off in Settings.
            </Text>
          )}

          {isEnabled && expenses.length === 0 && (
            <Text style={styles.cardBody}>
              Add expenses to get personalised AI suggestions.
            </Text>
          )}

          {isLoading && (
            <Text style={styles.cardBody}>Analysing your spending pattern…</Text>
          )}

          {isError && !isLoading && (
            <Text style={[styles.cardBody, { color: "#ff6b6b" }]}>
              Failed to load suggestions. Tap Refresh to try again.
            </Text>
          )}

          {!isLoading &&
            suggestions.map((tip) => (
              <View
                key={tip.id}
                style={styles.tipCard}
                testID={`insight-tip-${tip.id}`}
              >
                <Text style={styles.tipPriority}>
                  {tip.priority.replace("_", " ")}
                </Text>
                <Text style={styles.tipTitle}>{tip.title}</Text>
                <Text style={styles.tipBody}>{tip.description}</Text>
              </View>
            ))}
        </View>

      </ScrollView>

      {/* BANNER AD */}
      {/* <BannerAdFooter /> */}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#203654",
    padding: 14,
    gap: 8,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    color: THEME.text,
    fontWeight: "800",
    fontSize: 16,
  },
  cardBody: {
    color: THEME.textMuted,
    lineHeight: 20,
  },
  refreshBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: THEME.cardSoft,
    borderWidth: 1,
    borderColor: "#264364",
  },
  refreshBtnText: {
    color: THEME.accentBlue,
    fontSize: 12,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#19304A",
    paddingVertical: 7,
  },
  rowLabel: {
    color: THEME.textMuted,
  },
  rowValue: {
    color: THEME.text,
    fontWeight: "700",
  },
  tipCard: {
    backgroundColor: THEME.cardSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#264364",
    padding: 12,
    gap: 5,
  },
  tipPriority: {
    color: THEME.warning,
    textTransform: "uppercase",
    fontSize: 11,
    fontWeight: "700",
  },
  tipTitle: {
    color: THEME.text,
    fontWeight: "700",
  },
  tipBody: {
    color: THEME.textMuted,
  },
});
