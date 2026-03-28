import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { formatCategoryLabel, formatCurrency, THEME } from '../constants/expense';
import { useExpenseStore } from '../providers/expense-provider';
import type { ExpenseCategory, ExpenseItem } from '../types/expense';

const formatGroupHeader = (dateString: string) => {
  const targetDate = new Date(dateString);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  if (isSameDay(targetDate, today)) return 'Today';
  if (isSameDay(targetDate, yesterday)) return 'Yesterday';

  const day = targetDate.getDate();
  const month = targetDate.toLocaleString('default', { month: 'short' });
  return `${day}/${month}`;
};

export function HistoryScreen() {
  const { expenses, removeExpense, updateExpense, settings } = useExpenseStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(settings.categories[0] ?? 'other');

  const categories = useMemo<ExpenseCategory[]>(() => settings.categories, [settings.categories]);

  const groupedExpenses = useMemo(() => {
    const groups: Record<string, ExpenseItem[]> = {};
    expenses.forEach((expense) => {
      const targetDate = expense.date ? new Date(expense.date) : new Date(expense.createdAt);
      const dateKey = targetDate.toISOString().split('T')[0];
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(expense);
    });
    const sortedDateKeys = Object.keys(groups).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    return sortedDateKeys.map((dateKey) => ({
      dateKey,
      headerLabel: formatGroupHeader(dateKey),
      data: groups[dateKey].sort((a, b) => {
        const timeA = a.date ? new Date(a.date).getTime() : new Date(a.createdAt).getTime();
        const timeB = b.date ? new Date(b.date).getTime() : new Date(b.createdAt).getTime();
        return timeB - timeA;
      }),
    }));
  }, [expenses]);

  useEffect(() => {
    if (!categories.includes(category)) setCategory(categories[0] ?? 'other');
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
    setAmount('');
    setNote('');
    setLocationLabel('');
    setCategory(settings.categories[0] ?? 'other');
  }, [settings.categories]);

  const saveEdit = useCallback(() => {
    if (!editingId) return;
    const amountNumber = Number(amount);
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) return;
    updateExpense({
      id: editingId,
      amount: amountNumber,
      note,
      category,
      locationLabel: locationLabel.trim() || settings.travelLocation.trim() || 'Unknown location',
    });
    cancelEdit();
  }, [amount, cancelEdit, category, editingId, locationLabel, note, settings.travelLocation, updateExpense]);

  return (
    <View style={styles.root} testID="history-screen">
      <ScrollView contentContainerStyle={styles.content}>
        {groupedExpenses.length === 0 && (
          <Text style={styles.empty}>No expenses yet. Add your first one.</Text>
        )}
        {groupedExpenses.map((group) => (
          <View key={group.dateKey} style={styles.groupContainer}>
            <Text style={styles.dateHeader}>{group.headerLabel}</Text>
            {group.data.map((item) => {
              const editing = item.id === editingId;
              return (
                <View key={item.id} style={styles.itemCard} testID={`history-item-${item.id}`}>
                  {editing ? (
                    <View style={styles.editingWrap}>
                      <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} testID="edit-amount-input" />
                      <TextInput value={note} onChangeText={setNote} style={styles.input} testID="edit-note-input" />
                      <TextInput value={locationLabel} onChangeText={setLocationLabel} style={styles.input} testID="edit-location-input" />
                      <View style={styles.categoryWrap}>
                        {categories.map((itemCategory) => {
                          const selected = category === itemCategory;
                          return (
                            <Pressable key={itemCategory} onPress={() => setCategory(itemCategory)} style={[styles.chip, selected ? styles.chipActive : null]}>
                              <Text style={[styles.chipText, selected ? styles.chipTextActive : null]}>{formatCategoryLabel(itemCategory)}</Text>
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
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryText}>{formatCategoryLabel(item.category)}</Text>
                        </View>
                        <View style={styles.iconActions}>
                          <Pressable onPress={() => startEdit(item)} hitSlop={15}>
                            <Feather name="edit-2" color={THEME.accentBlue} size={18} />
                          </Pressable>
                          <Pressable onPress={() => removeExpense(item.id)} hitSlop={15}>
                            <Feather name="trash-2" color={THEME.danger} size={18} />
                          </Pressable>
                        </View>
                      </View>
                      <View style={styles.bottomRow}>
                        <Text style={styles.locationText}>{item.locationLabel || 'Unknown location'}</Text>
                        {item.note ? (
                          <>
                            <Text style={styles.bulletPoint}> • </Text>
                            <Text style={styles.noteText} numberOfLines={1}>{item.note}</Text>
                          </>
                        ) : null}
                      </View>
                    </>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  content: { padding: 16, gap: 16, paddingBottom: 30 },
  empty: { color: THEME.textMuted, textAlign: 'center', marginTop: 30 },
  groupContainer: { gap: 10 },
  dateHeader: { color: THEME.text, fontSize: 18, fontWeight: '800', marginLeft: 4, marginTop: 12 },
  itemCard: { backgroundColor: THEME.card, borderRadius: 12, borderWidth: 1, borderColor: '#203654', paddingHorizontal: 16, paddingVertical: 14, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amount: { color: THEME.text, fontWeight: '800', fontSize: 18, flex: 1 },
  categoryBadge: { backgroundColor: THEME.cardSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginRight: 12 },
  categoryText: { color: THEME.accentBlue, fontWeight: '700', fontSize: 12 },
  iconActions: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  bottomRow: { flexDirection: 'row', alignItems: 'center' },
  locationText: { color: THEME.textMuted, fontSize: 13, fontWeight: '500' },
  bulletPoint: { color: '#28486B', fontSize: 13 },
  noteText: { color: THEME.textMuted, fontSize: 13, flex: 1 },
  rowButtons: { marginTop: 8, flexDirection: 'row', gap: 10 },
  editingWrap: { gap: 8 },
  input: { backgroundColor: '#0F1E31', borderRadius: 10, borderWidth: 1, borderColor: '#28486B', paddingHorizontal: 10, paddingVertical: 10, color: THEME.text },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 14, backgroundColor: THEME.cardSoft, paddingHorizontal: 10, paddingVertical: 7 },
  chipActive: { backgroundColor: THEME.accent },
  chipText: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#042317' },
  editSave: { backgroundColor: THEME.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  editSaveText: { color: '#042317', fontWeight: '700' },
  editCancel: { backgroundColor: THEME.cardSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  editCancelText: { color: THEME.text, fontWeight: '700' },
});