import DateTimePicker from '@react-native-community/datetimepicker';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { BannerAdFooter } from '../components/BannerAdFooter';
import { formatCategoryLabel, THEME } from '../constants/expense';
import { useInterstitialAd } from '../hooks/useInterstitialAd';
import { useExpenseStore } from '../providers/expense-provider';
import type { ExpenseCategory } from '../types/expense';
import { getCurrentLocationLabel } from '../utils/location';
import { usePremium } from '../hooks/usePremium';

const INTERSTITIAL_EVERY_N_SAVES = 3;
const FREE_DAILY_LIMIT = 5;

export function AddExpenseScreen() {
  const { addExpense, settings, addCategory, expenses } = useExpenseStore();
  const { showAd } = useInterstitialAd();
  const saveCountRef = useMemo(() => ({ current: 0 }), []);
  const { isPremium } = usePremium();

  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(settings.categories[0] ?? 'other');
  const [isLocating, setIsLocating] = useState(false);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const amountNumber = useMemo(() => Number(amount), [amount]);
  const categoryList = useMemo(() => settings.categories, [settings.categories]);

  // ── Daily usage derived from store (always fresh) ─────────────────────
  const todayCount = useMemo(() => {
    const todayStr = new Date().toDateString();
    return expenses.filter(
      (e) => new Date(e.date ?? e.createdAt).toDateString() === todayStr,
    ).length;
  }, [expenses]);

  const isAtDailyLimit = !isPremium && todayCount >= FREE_DAILY_LIMIT;

  useEffect(() => {
    if (!categoryList.includes(category)) setCategory(categoryList[0] ?? 'other');
  }, [category, categoryList]);

  const onUseCurrentLocation = useCallback(async () => {
    setIsLocating(true);
    const label = await getCurrentLocationLabel();
    setLocationLabel(label);
    setIsLocating(false);
  }, []);

  const handleSaveNewCategory = useCallback(() => {
    const normalized = newCategoryName.trim().toLowerCase();
    if (!normalized) { setShowNewCategoryInput(false); return; }
    if (categoryList.includes(normalized)) {
      Alert.alert('Exists', 'This category already exists.');
      setCategory(normalized);
    } else {
      addCategory(normalized);
      setCategory(normalized);
    }
    setNewCategoryName('');
    setShowNewCategoryInput(false);
  }, [newCategoryName, categoryList, addCategory]);

  const onSave = useCallback(() => {
    // ── Daily limit check ────────────────────────────────────────────────
    if (isAtDailyLimit) {
      Alert.alert(
        '🚫 Daily Limit Reached',
        `You've logged ${FREE_DAILY_LIMIT} expenses today — that's the free plan limit.\n\nUpgrade to Premium for unlimited daily expense tracking, AI insights, and more.`,
        [
          { text: 'Maybe Later', style: 'cancel' },
          {
            text: '⭐ Upgrade to Premium',
            onPress: () => {
              // Navigate to your paywall / upgrade screen here
              // navigation.navigate('Paywall');
            },
          },
        ],
      );
      return;
    }

    // ── Validation ───────────────────────────────────────────────────────
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      Alert.alert('Invalid amount', 'Please enter a valid spending amount.');
      return;
    }

    const finalLocation =
      locationLabel.trim() || settings.travelLocation.trim() || 'Unknown location';

    // ── addExpense returns false if store-level guard blocked it ─────────
    const saved = addExpense({
      amount: amountNumber,
      category,
      note,
      locationLabel: finalLocation,
      date: date.toISOString(),
    });

    if (!saved) {
      // Shouldn't normally reach here since we check isAtDailyLimit above,
      // but acts as a safety net if state was stale.
      Alert.alert(
        '🚫 Daily Limit Reached',
        `You've used all ${FREE_DAILY_LIMIT} free expenses for today. Come back tomorrow or upgrade to Premium.`,
        [
          { text: 'OK', style: 'cancel' },
          { text: '⭐ Go Premium', onPress: () => { /* navigate to paywall */ } },
        ],
      );
      return;
    }

    // ── Reset form ───────────────────────────────────────────────────────
    setAmount('');
    setNote('');
    setLocationLabel('');
    setDate(new Date());
    setShowNewCategoryInput(false);

    Alert.alert('✅ Saved', 'Expense added successfully.');

    saveCountRef.current += 1;
    if (saveCountRef.current % INTERSTITIAL_EVERY_N_SAVES === 0) setTimeout(showAd, 500);
  }, [
    addExpense, amountNumber, category, isAtDailyLimit,
    locationLabel, note, settings.travelLocation, date, showAd, saveCountRef,
  ]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      testID="add-expense-screen"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Daily usage banner ── */}
        {!isPremium && (
          <View style={[styles.usageBanner, isAtDailyLimit && styles.usageBannerFull]}>
            <Feather
              name={isAtDailyLimit ? 'alert-circle' : 'info'}
              color={isAtDailyLimit ? THEME.danger : THEME.accentBlue}
              size={13}
            />
            <Text style={[styles.usageBannerText, isAtDailyLimit && styles.usageBannerTextFull]}>
              {isAtDailyLimit
                ? `Daily limit reached (${FREE_DAILY_LIMIT}/${FREE_DAILY_LIMIT}) — Upgrade for unlimited tracking`
                : `${todayCount}/${FREE_DAILY_LIMIT} free expenses used today`}
            </Text>
            {isAtDailyLimit && (
              <Pressable style={styles.upgradeChip} onPress={() => { /* navigate to paywall */ }}>
                <Text style={styles.upgradeChipText}>⭐ Go Premium</Text>
              </Pressable>
            )}
          </View>
        )}

        <Text style={styles.helperText}>Currency: {settings.currency}</Text>

        <Text style={styles.label}>Amount spent</Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={THEME.textMuted}
          style={[styles.input, isAtDailyLimit && styles.inputDisabled]}
          editable={!isAtDailyLimit}
          testID="amount-input"
        />

        <Text style={styles.label}>Date</Text>
        <Pressable
          style={[styles.input, isAtDailyLimit && styles.inputDisabled]}
          onPress={() => !isAtDailyLimit && setShowDatePicker(true)}
        >
          <Text style={{ color: isAtDailyLimit ? THEME.textMuted : THEME.text }}>
            {date.toDateString()}
          </Text>
        </Pressable>
        {showDatePicker && (
          <DateTimePicker
            value={date}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            onChange={(_, selectedDate) => {
              setShowDatePicker(false);
              if (selectedDate) setDate(selectedDate);
            }}
          />
        )}

        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryWrap}>
          {categoryList.map((item) => {
            const selected = category === item;
            return (
              <Pressable
                key={item}
                onPress={() => !isAtDailyLimit && setCategory(item)}
                style={[styles.categoryChip, selected ? styles.categoryChipActive : null]}
                testID={`category-${item}`}
              >
                <Text style={[styles.categoryText, selected ? styles.categoryTextActive : null]}>
                  {formatCategoryLabel(item)}
                </Text>
              </Pressable>
            );
          })}
          {!showNewCategoryInput && isPremium && (
            <Pressable
              style={[styles.categoryChip, styles.addCategoryChip]}
              onPress={() => setShowNewCategoryInput(true)}
            >
              <Text style={styles.addCategoryText}>+ Add New</Text>
            </Pressable>
          )}
        </View>

        {showNewCategoryInput && (
          <View style={styles.newCategoryRow}>
            <TextInput
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder="New category..."
              placeholderTextColor={THEME.textMuted}
              style={[styles.input, styles.newCategoryInput]}
              autoFocus
              onSubmitEditing={handleSaveNewCategory}
            />
            <Pressable onPress={handleSaveNewCategory} style={styles.quickSaveBtn}>
              <Text style={styles.quickSaveText}>Add</Text>
            </Pressable>
            <Pressable onPress={() => setShowNewCategoryInput(false)} style={styles.quickCancelBtn}>
              <Text style={styles.quickCancelText}>✕</Text>
            </Pressable>
          </View>
        )}

        <Text style={styles.label}>Note</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Dinner, train pass, museum ticket..."
          placeholderTextColor={THEME.textMuted}
          style={[styles.input, isAtDailyLimit && styles.inputDisabled]}
          editable={!isAtDailyLimit}
          testID="note-input"
        />

        <Text style={styles.label}>Location</Text>
        <TextInput
          value={locationLabel}
          onChangeText={setLocationLabel}
          placeholder="Bangkok, Rome, Bali"
          placeholderTextColor={THEME.textMuted}
          style={[styles.input, isAtDailyLimit && styles.inputDisabled]}
          editable={!isAtDailyLimit}
          testID="location-input"
        />

        <Pressable
          onPress={onUseCurrentLocation}
          style={[styles.locationButton, isAtDailyLimit && { opacity: 0.4 }]}
          disabled={isLocating || isAtDailyLimit}
          testID="use-location-button"
        >
          <Text style={styles.locationButtonText}>
            {isLocating ? 'Finding location...' : 'Use current location'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onSave}
          style={[styles.saveButton, isAtDailyLimit && styles.saveButtonDisabled]}
          testID="save-expense-button"
        >
          <Text style={styles.saveButtonText}>
            {isAtDailyLimit ? '🚫 Daily Limit Reached' : 'Save Expense'}
          </Text>
        </Pressable>
      </ScrollView>
      <BannerAdFooter />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  content: { padding: 18, gap: 10, paddingBottom: 40 },

  // Usage banner
  usageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#0B1929',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#1E3859',
    flexWrap: 'wrap',
  },
  usageBannerFull: {
    backgroundColor: '#1A0A0D',
    borderColor: '#3C1C24',
  },
  usageBannerText: {
    color: THEME.accentBlue,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  usageBannerTextFull: {
    color: THEME.danger,
  },
  upgradeChip: {
    backgroundColor: THEME.accent,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  upgradeChipText: {
    color: '#042317',
    fontWeight: '800',
    fontSize: 11,
  },

  helperText: { color: THEME.accentBlue, fontWeight: '600' },
  label: { color: THEME.text, fontWeight: '600', marginTop: 8 },
  input: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1A2C44',
    color: THEME.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputDisabled: {
    opacity: 0.4,
  },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: '#27405F',
  },
  categoryChipActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  categoryText: { color: THEME.textMuted, fontWeight: '600', fontSize: 12 },
  categoryTextActive: { color: '#052319' },
  addCategoryChip: { borderStyle: 'dashed', borderColor: THEME.textMuted, backgroundColor: 'transparent' },
  addCategoryText: { color: THEME.textMuted, fontWeight: '600', fontSize: 12 },
  newCategoryRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
  newCategoryInput: { flex: 1, paddingVertical: 8 },
  quickSaveBtn: { backgroundColor: THEME.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  quickSaveText: { color: '#042317', fontWeight: '700' },
  quickCancelBtn: { backgroundColor: '#3C1C24', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  quickCancelText: { color: THEME.danger, fontWeight: '700' },
  locationButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: THEME.cardSoft,
  },
  locationButtonText: { color: THEME.accentBlue, fontWeight: '600' },
  saveButton: {
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: THEME.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#1A0A0D',
    borderWidth: 1,
    borderColor: '#3C1C24',
  },
  saveButtonText: { color: '#042317', fontWeight: '700', fontSize: 15 },
});