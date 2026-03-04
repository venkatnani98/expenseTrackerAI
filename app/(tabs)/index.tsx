import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { formatCurrency, THEME } from "@/constants/expense";
import { useExpenseStore } from "@/providers/expense-provider";
import { generateSavingsSuggestions } from "@/utils/ai";

export default function DashboardScreen() {
  const { budget, setBudget, totalSpent, remaining, expenses, settings } = useExpenseStore();
  const animatedProgress = useRef(new Animated.Value(0)).current;

  const progress = useMemo<number>(() => {
    if (budget <= 0) {
      return 0;
    }
    return Math.min(1, totalSpent / budget);
  }, [budget, totalSpent]);

  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: progress,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [animatedProgress, progress]);

  const dailyPace = useMemo<string>(() => {
    if (progress >= 1) {
      return "Over budget";
    }
    if (progress > 0.8) {
      return "High spending pace";
    }
    if (progress > 0.55) {
      return "Moderate pace";
    }
    return "On track";
  }, [progress]);

  const latestLocationLabel = expenses[0]?.locationLabel ?? (settings.travelLocation.trim() || "Current area");

  const aiQuery = useQuery({
    queryKey: ["ai-home-suggestions", budget, totalSpent, latestLocationLabel, expenses],
    queryFn: async () =>
      generateSavingsSuggestions({
        budget,
        totalSpent,
        locationLabel: latestLocationLabel,
        expenses,
      }),
    enabled: budget > 0 && settings.aiSuggestionsEnabled,
  });

  const onBudgetChange = useCallback(
    (text: string) => {
      const nextValue = Number(text);
      if (!Number.isFinite(nextValue)) {
        setBudget(0);
        return;
      }
      setBudget(nextValue);
    },
    [setBudget],
  );

  const progressWidth = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.root} testID="dashboard-screen">
      <Stack.Screen options={{ title: "Travel Budget" }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Remaining Budget</Text>
          <Text style={styles.heroAmount}>{formatCurrency(remaining, settings.currency)}</Text>
          <Text style={styles.heroSub}>
            Spent {formatCurrency(totalSpent, settings.currency)} of {formatCurrency(budget, settings.currency)}
          </Text>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
          <Text style={styles.paceText}>{dailyPace}</Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Set available amount</Text>
          <TextInput
            value={budget > 0 ? String(budget) : ""}
            onChangeText={onBudgetChange}
            keyboardType="decimal-pad"
            placeholder="Enter total trip budget"
            placeholderTextColor={THEME.textMuted}
            style={styles.budgetInput}
            testID="budget-input"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>AI saving tips</Text>
          {!settings.aiSuggestionsEnabled ? (
            <Text style={styles.tipDescription}>AI suggestions are turned off in Settings.</Text>
          ) : null}
          {aiQuery.isLoading ? <Text style={styles.tipDescription}>Generating smart suggestions...</Text> : null}
          {aiQuery.data?.map((tip) => (
            <Pressable key={tip.id} style={styles.tipCard} testID={`dashboard-tip-${tip.id}`}>
              <Text style={styles.tipTitle}>{tip.title}</Text>
              <Text style={styles.tipDescription}>{tip.description}</Text>
            </Pressable>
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
    gap: 14,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#1F3453",
  },
  heroTitle: {
    color: THEME.textMuted,
    fontWeight: "600",
  },
  heroAmount: {
    color: THEME.text,
    fontSize: 34,
    fontWeight: "800",
    marginTop: 8,
  },
  heroSub: {
    color: THEME.textMuted,
    marginTop: 6,
  },
  progressTrack: {
    marginTop: 14,
    height: 10,
    borderRadius: 20,
    backgroundColor: "#102135",
    overflow: "hidden",
  },
  progressFill: {
    height: 10,
    backgroundColor: THEME.accent,
  },
  paceText: {
    color: THEME.accentBlue,
    fontWeight: "600",
    marginTop: 10,
  },
  sectionCard: {
    backgroundColor: THEME.cardSoft,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    color: THEME.text,
    fontWeight: "700",
  },
  budgetInput: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#264364",
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  tipCard: {
    borderRadius: 12,
    backgroundColor: "#0C1A2B",
    borderWidth: 1,
    borderColor: "#1E3859",
    padding: 12,
    gap: 5,
  },
  tipTitle: {
    color: THEME.text,
    fontWeight: "700",
  },
  tipDescription: {
    color: THEME.textMuted,
  },
});
