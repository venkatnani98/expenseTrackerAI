import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { formatCategoryLabel, formatCurrency, THEME } from "@/constants/expense";
import { useExpenseStore } from "@/providers/expense-provider";
import { generateSavingsSuggestions } from "@/utils/ai";

export default function InsightsScreen() {
  const { expenses, budget, totalSpent, settings } = useExpenseStore();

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

  const latestLocationLabel = expenses[0]?.locationLabel ?? (settings.travelLocation.trim() || "Current area");

  const aiQuery = useQuery({
    queryKey: ["ai-insights", budget, totalSpent, latestLocationLabel, expenses],
    queryFn: async () =>
      generateSavingsSuggestions({
        budget,
        totalSpent,
        locationLabel: latestLocationLabel,
        expenses,
      }),
    enabled: budget > 0 && settings.aiSuggestionsEnabled,
  });

  return (
    <View style={styles.root} testID="insights-screen">
      <Stack.Screen options={{ title: "Insights" }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Overspending alert</Text>
          <Text style={styles.cardBody}>
            {topCategory && topCategory[1] > 0
              ? `You are spending the most on ${formatCategoryLabel(topCategory[0])}.`
              : "Add expenses to unlock overspending alerts."}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Category breakdown</Text>
          {Object.keys(categoryTotals).map((key) => (
            <View key={key} style={styles.row}>
              <Text style={styles.rowLabel}>{formatCategoryLabel(key)}</Text>
              <Text style={styles.rowValue}>{formatCurrency(categoryTotals[key] ?? 0, settings.currency)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI local savings ideas</Text>
          {!settings.aiSuggestionsEnabled ? <Text style={styles.cardBody}>AI suggestions are turned off in Settings.</Text> : null}
          {aiQuery.isLoading ? <Text style={styles.cardBody}>Analyzing your spending pattern...</Text> : null}
          {aiQuery.data?.map((tip) => (
            <View key={tip.id} style={styles.tipCard} testID={`insight-tip-${tip.id}`}>
              <Text style={styles.tipPriority}>{tip.priority.replace("_", " ")}</Text>
              <Text style={styles.tipTitle}>{tip.title}</Text>
              <Text style={styles.tipBody}>{tip.description}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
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
  cardTitle: {
    color: THEME.text,
    fontWeight: "800",
    fontSize: 16,
  },
  cardBody: {
    color: THEME.textMuted,
    lineHeight: 20,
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
