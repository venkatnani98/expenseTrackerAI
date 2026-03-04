import { Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { formatCategoryLabel, THEME } from "@/constants/expense";
import { useExpenseStore } from "@/providers/expense-provider";
import { getCurrentLocationLabel } from "@/utils/location";
import type { ExpenseCategory } from "@/types/expense";

export default function AddExpenseScreen() {
  const { addExpense, settings } = useExpenseStore();
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [category, setCategory] = useState<ExpenseCategory>(settings.categories[0] ?? "other");
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const amountNumber = useMemo<number>(() => Number(amount), [amount]);

  const categoryList = useMemo<ExpenseCategory[]>(() => settings.categories, [settings.categories]);

  useEffect(() => {
    if (!categoryList.includes(category)) {
      setCategory(categoryList[0] ?? "other");
    }
  }, [category, categoryList]);

  const onUseCurrentLocation = useCallback(async () => {
    setIsLocating(true);
    const label = await getCurrentLocationLabel();
    setLocationLabel(label);
    setIsLocating(false);
  }, []);

  const onSave = useCallback(() => {
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      Alert.alert("Invalid amount", "Please enter a valid spending amount.");
      return;
    }

    const finalLocation = locationLabel.trim() || settings.travelLocation.trim() || "Unknown location";
    console.log("[AddExpense] adding expense", { amountNumber, category, note, finalLocation });
    addExpense({
      amount: amountNumber,
      category,
      note,
      locationLabel: finalLocation,
    });
    setAmount("");
    setNote("");
    setLocationLabel("");
    Alert.alert("Saved", "Expense added successfully.");
  }, [addExpense, amountNumber, category, locationLabel, note, settings.travelLocation]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      testID="add-expense-screen"
    >
      <Stack.Screen options={{ title: "Add Expense" }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.helperText}>Currency: {settings.currency}</Text>
        <Text style={styles.label}>Amount spent</Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={THEME.textMuted}
          style={styles.input}
          testID="amount-input"
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryWrap}>
          {categoryList.map((item) => {
            const selected = category === item;
            return (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[styles.categoryChip, selected ? styles.categoryChipActive : null]}
                testID={`category-${item}`}
              >
                <Text style={[styles.categoryText, selected ? styles.categoryTextActive : null]}>
                  {formatCategoryLabel(item)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Note</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Dinner, train pass, museum ticket..."
          placeholderTextColor={THEME.textMuted}
          style={styles.input}
          testID="note-input"
        />

        <Text style={styles.label}>Location</Text>
        <TextInput
          value={locationLabel}
          onChangeText={setLocationLabel}
          placeholder="Bangkok, Rome, Bali"
          placeholderTextColor={THEME.textMuted}
          style={styles.input}
          testID="location-input"
        />

        <Pressable
          onPress={onUseCurrentLocation}
          style={styles.locationButton}
          disabled={isLocating}
          testID="use-location-button"
        >
          <Text style={styles.locationButtonText}>{isLocating ? "Finding location..." : "Use current location"}</Text>
        </Pressable>

        <Pressable onPress={onSave} style={styles.saveButton} testID="save-expense-button">
          <Text style={styles.saveButtonText}>Save Expense</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 18,
    gap: 10,
    paddingBottom: 40,
  },
  helperText: {
    color: THEME.accentBlue,
    fontWeight: "600",
  },
  label: {
    color: THEME.text,
    fontWeight: "600",
    marginTop: 8,
  },
  input: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1A2C44",
    color: THEME.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: "#27405F",
  },
  categoryChipActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  categoryText: {
    color: THEME.textMuted,
    fontWeight: "600",
    fontSize: 12,
  },
  categoryTextActive: {
    color: "#052319",
  },
  locationButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: THEME.cardSoft,
  },
  locationButtonText: {
    color: THEME.accentBlue,
    fontWeight: "600",
  },
  saveButton: {
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: THEME.accent,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#042317",
    fontWeight: "700",
    fontSize: 15,
  },
});
