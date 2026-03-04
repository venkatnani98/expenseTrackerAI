import { Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { formatCategoryLabel, formatCurrency, THEME } from "@/constants/expense";
import { useExpenseStore } from "@/providers/expense-provider";
import type { ExpenseCategory, ExpenseItem } from "@/types/expense";

export default function HistoryScreen() {
  const { expenses, removeExpense, updateExpense, settings } = useExpenseStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [category, setCategory] = useState<ExpenseCategory>(settings.categories[0] ?? "other");

  const categories = useMemo<ExpenseCategory[]>(() => settings.categories, [settings.categories]);
  const sortedExpenses = useMemo<ExpenseItem[]>(() => expenses, [expenses]);

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory(categories[0] ?? "other");
    }
  }, [categories, category]);

  const startEdit = useCallback((item: ExpenseItem) => {
    setEditingId(item.id);
    setAmount(String(item.amount));
    setNote(item.note);
    setLocationLabel(item.locationLabel);
    setCategory(item.category);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setAmount("");
    setNote("");
    setLocationLabel("");
    setCategory(settings.categories[0] ?? "other");
  }, [settings.categories]);

  const saveEdit = useCallback(() => {
    if (!editingId) {
      return;
    }

    const amountNumber = Number(amount);
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      return;
    }

    updateExpense({
      id: editingId,
      amount: amountNumber,
      note,
      category,
      locationLabel: locationLabel.trim() || settings.travelLocation.trim() || "Unknown location",
    });
    cancelEdit();
  }, [amount, cancelEdit, category, editingId, locationLabel, note, settings.travelLocation, updateExpense]);

  return (
    <View style={styles.root} testID="history-screen">
      <Stack.Screen options={{ title: "Expense History" }} />
      <ScrollView contentContainerStyle={styles.content}>
        {sortedExpenses.length === 0 ? <Text style={styles.empty}>No expenses yet. Add your first one.</Text> : null}

        {sortedExpenses.map((item) => {
          const editing = item.id === editingId;
          return (
            <View key={item.id} style={styles.itemCard} testID={`history-item-${item.id}`}>
              {editing ? (
                <View style={styles.editingWrap}>
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    style={styles.input}
                    testID="edit-amount-input"
                  />
                  <TextInput value={note} onChangeText={setNote} style={styles.input} testID="edit-note-input" />
                  <TextInput
                    value={locationLabel}
                    onChangeText={setLocationLabel}
                    style={styles.input}
                    testID="edit-location-input"
                  />
                  <View style={styles.categoryWrap}>
                    {categories.map((itemCategory) => {
                      const selected = category === itemCategory;
                      return (
                        <Pressable
                          key={itemCategory}
                          onPress={() => setCategory(itemCategory)}
                          style={[styles.chip, selected ? styles.chipActive : null]}
                        >
                          <Text style={[styles.chipText, selected ? styles.chipTextActive : null]}>
                            {formatCategoryLabel(itemCategory)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.rowButtons}>
                    <Pressable onPress={saveEdit} style={styles.editSave} testID="save-edit-button">
                      <Text style={styles.editSaveText}>Save</Text>
                    </Pressable>
                    <Pressable onPress={cancelEdit} style={styles.editCancel} testID="cancel-edit-button">
                      <Text style={styles.editCancelText}>Cancel</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <>
                  <View style={styles.topRow}>
                    <Text style={styles.amount}>{formatCurrency(item.amount, settings.currency)}</Text>
                    <Text style={styles.category}>{formatCategoryLabel(item.category)}</Text>
                  </View>
                  <Text style={styles.note}>{item.note || "No note"}</Text>
                  <Text style={styles.meta}>{item.locationLabel || "Unknown location"}</Text>
                  <Text style={styles.meta}>{new Date(item.createdAt).toLocaleString()}</Text>
                  <View style={styles.rowButtons}>
                    <Pressable onPress={() => startEdit(item)} style={styles.actionButton} testID={`edit-${item.id}`}>
                      <Text style={styles.actionButtonText}>Edit</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => removeExpense(item.id)}
                      style={[styles.actionButton, styles.deleteButton]}
                      testID={`delete-${item.id}`}
                    >
                      <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          );
        })}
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
    paddingBottom: 30,
  },
  empty: {
    color: THEME.textMuted,
    textAlign: "center",
    marginTop: 30,
  },
  itemCard: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#203654",
    padding: 14,
    gap: 5,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  amount: {
    color: THEME.text,
    fontWeight: "800",
    fontSize: 20,
  },
  category: {
    color: THEME.accentBlue,
    fontWeight: "700",
  },
  note: {
    color: THEME.text,
  },
  meta: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  rowButtons: {
    marginTop: 8,
    flexDirection: "row",
    gap: 10,
  },
  actionButton: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: THEME.cardSoft,
  },
  actionButtonText: {
    color: THEME.text,
    fontWeight: "600",
  },
  deleteButton: {
    backgroundColor: "#3C1C24",
  },
  deleteButtonText: {
    color: THEME.danger,
  },
  editingWrap: {
    gap: 8,
  },
  input: {
    backgroundColor: "#0F1E31",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#28486B",
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: THEME.text,
  },
  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 14,
    backgroundColor: THEME.cardSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: THEME.accent,
  },
  chipText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#042317",
  },
  editSave: {
    backgroundColor: THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  editSaveText: {
    color: "#042317",
    fontWeight: "700",
  },
  editCancel: {
    backgroundColor: THEME.cardSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  editCancelText: {
    color: THEME.text,
    fontWeight: "700",
  },
});
