// src/screens/TripSelectorScreen.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { countries } from 'country-data';

import { THEME, formatCurrency } from '../constants/expense';
import { useExpenseStore } from '../providers/expense-provider';

// ── Storage keys ──────────────────────────────────────────────────────────
const STORAGE_KEY_TRIPS = '@expense_tracker_trips';
const STORAGE_KEY_ACTIVE_TRIP = '@expense_tracker_active_trip_id';

// ── Country list ──────────────────────────────────────────────────────────
const COUNTRY_OPTIONS = Array.from(
  new Map(
    Object.values(countries)
      .filter((c: any) => c.alpha2 && c.currencies?.length)
      .map((c: any) => [
        c.alpha2,
        { name: c.name, code: c.alpha2, currency: c.currencies[0] },
      ])
  ).values()
).sort((a, b) => a.name.localeCompare(b.name));

// ── Types ─────────────────────────────────────────────────────────────────
export interface Trip {
  id: string;
  name: string;
  destination: string;
  country: string;
  currency: string;
  visitPurpose: string;
  spendingMode: 'save' | 'balanced' | 'enjoy';
  startDate: string;
  endDate?: string;
  tripDays: number;
  budget: number;
  expenseCount: number;
  totalSpent: number;
  createdAt: string;
}

type TripDraft = Omit<Trip, 'id' | 'createdAt' | 'expenseCount' | 'totalSpent'>;

// ── Helpers ───────────────────────────────────────────────────────────────
const formatDateRange = (start: string, end?: string) => {
  const s = new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (!end) return `From ${s}`;
  const e = new Date(end).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${s} – ${e}`;
};

const getBudgetStatus = (spent: number, budget: number) => {
  if (budget <= 0) return { label: 'No budget set', color: THEME.textMuted };
  const pct = spent / budget;
  if (pct >= 1) return { label: 'Over budget', color: THEME.danger };
  if (pct > 0.8) return { label: 'Almost spent', color: THEME.warning };
  return { label: `${Math.round((1 - pct) * 100)}% remaining`, color: THEME.accentBlue };
};

// ── AsyncStorage helpers ──────────────────────────────────────────────────
async function loadTripsFromStorage(): Promise<{ trips: Trip[]; activeTripId: string | null }> {
  try {
    const [tripsJson, activeTripId] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_TRIPS),
      AsyncStorage.getItem(STORAGE_KEY_ACTIVE_TRIP),
    ]);
    return {
      trips: tripsJson ? JSON.parse(tripsJson) : [],
      activeTripId: activeTripId ?? null,
    };
  } catch {
    return { trips: [], activeTripId: null };
  }
}

async function saveTripsToStorage(trips: Trip[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY_TRIPS, JSON.stringify(trips));
  } catch {
    // fail silently — UI state is still correct
  }
}

async function saveActiveTripIdToStorage(id: string | null): Promise<void> {
  try {
    if (id === null) {
      await AsyncStorage.removeItem(STORAGE_KEY_ACTIVE_TRIP);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY_ACTIVE_TRIP, id);
    }
  } catch {
    // fail silently
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────────────────────
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={empty.wrap} testID="no-trips-empty">
      <View style={empty.iconRing}>
        <Feather name="map" color={THEME.accentBlue} size={32} />
      </View>
      <Text style={empty.title}>No trips yet</Text>
      <Text style={empty.body}>
        Create your first trip to start tracking expenses and get AI-powered travel insights.
      </Text>
      <Pressable style={empty.cta} onPress={onAdd} testID="empty-add-trip-btn">
        <Text style={empty.ctaText}>Create First Trip</Text>
      </Pressable>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Add / Edit Trip Sheet
// ─────────────────────────────────────────────────────────────────────────
interface AddTripSheetProps {
  initialValues?: Partial<TripDraft>;
  onCancel: () => void;
  onSave: (t: TripDraft) => void;
}

function AddTripSheet({ initialValues, onCancel, onSave }: AddTripSheetProps) {
  const isEditing = !!initialValues;

  const [countryCode, setCountryCode] = useState(initialValues?.country ?? 'AE');
  const currency = useMemo(
      () =>
        COUNTRY_OPTIONS.find((c) => c.code === countryCode)?.currency ??
        initialValues?.currency ??
        'AED',
      [countryCode, initialValues?.currency],
    );

  const onCountryChange = useCallback((code: string) => {
    setCountryCode(code);
    // currency auto-derives from countryCode — no setCurrency needed
  }, []);
  const [destination, setDestination] = useState(initialValues?.destination ?? '');

  const [name, setName] = useState(initialValues?.name ?? '');
  const [visitPurpose, setVisitPurpose] = useState(initialValues?.visitPurpose ?? '');

  const [startDate, setStartDate] = useState<Date>(
    initialValues?.startDate ? new Date(initialValues.startDate) : new Date(),
  );
  const [endDate, setEndDate] = useState<Date | null>(
    initialValues?.endDate ? new Date(initialValues.endDate) : null,
  );
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [tripDays, setTripDays] = useState(
    initialValues?.tripDays ? String(initialValues.tripDays) : '',
  );

  const [budget, setBudget] = useState(
    initialValues?.budget ? String(initialValues.budget) : '',
  );
  const [spendingMode, setSpendingMode] = useState<'save' | 'balanced' | 'enjoy'>(
    initialValues?.spendingMode ?? 'balanced',
  );

  const handleSave = useCallback(() => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please give this trip a name.');
      return;
    }
    if (!destination.trim()) {
      Alert.alert('Destination required', 'Which city are you travelling to?');
      return;
    }
    const days = Number(tripDays);
    if (!tripDays || !Number.isFinite(days) || days <= 0) {
      Alert.alert('Trip duration required', 'Enter how many days your trip lasts.');
      return;
    }
    onSave({
      name: name.trim(),
      destination: destination.trim(),
      country: countryCode,
      currency,
      visitPurpose: visitPurpose.trim(),
      spendingMode,
      startDate: startDate.toISOString(),
      endDate: endDate?.toISOString(),
      tripDays: days,
      budget: Number(budget) || 0,
    });
  }, [name, destination, countryCode, currency, visitPurpose, spendingMode,
      startDate, endDate, tripDays, budget, onSave]);

  return (
    <View style={sheet.wrap} testID="add-trip-sheet">
      <Text style={sheet.title}>{isEditing ? 'Edit Trip' : 'New Trip'}</Text>

      {/* ─── WHERE ─── */}
      <View style={sheet.section}>
        <Text style={sheet.sectionLabel}>WHERE ARE YOU GOING?</Text>

        <Text style={sheet.label}>Country *</Text>
        <View style={sheet.pickerWrapper}>
          <Picker
            selectedValue={countryCode}
            onValueChange={onCountryChange}
            dropdownIconColor="#fff"
            style={{ color: '#fff' }}
          >
            {COUNTRY_OPTIONS.map((c) => (
              <Picker.Item key={c.code} label={`${c.name} (${c.currency})`} value={c.code} />
            ))}
          </Picker>
        </View>

        <Text style={sheet.label}>City *</Text>
        <TextInput
          value={destination}
          onChangeText={setDestination}
          placeholder="Dubai, Tokyo, Rome…"
          placeholderTextColor={THEME.textMuted}
          style={sheet.input}
          testID="trip-destination-input"
        />

        <View style={sheet.currencyRow}>
          <Feather name="credit-card" color={THEME.accentBlue} size={13} />
          <Text style={sheet.currencyLabel}>Currency:</Text>
          <Text style={sheet.currencyValue}>{currency}</Text>
          <Text style={sheet.currencyHint}>(auto-set from country)</Text>
        </View>
      </View>

      {/* ─── DETAILS ─── */}
      <View style={sheet.section}>
        <Text style={sheet.sectionLabel}>TRIP DETAILS</Text>

        <Text style={sheet.label}>Trip name *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Summer Europe 2025"
          placeholderTextColor={THEME.textMuted}
          style={sheet.input}
          testID="trip-name-input"
        />

        <Text style={sheet.label}>Purpose of visit</Text>
        <TextInput
          value={visitPurpose}
          onChangeText={setVisitPurpose}
          placeholder="Holiday, job hunting, business…"
          placeholderTextColor={THEME.textMuted}
          style={sheet.input}
          testID="trip-purpose-input"
        />
        <Text style={sheet.helper}>Helps AI give personalised suggestions</Text>
      </View>

      {/* ─── DATES ─── */}
      <View style={sheet.section}>
        <Text style={sheet.sectionLabel}>DATES & DURATION</Text>

        <View style={sheet.row}>
          <View style={sheet.half}>
            <Text style={sheet.label}>Start date</Text>
            <Pressable style={sheet.dateBtn} onPress={() => setShowStartPicker(true)}>
              <Feather name="calendar" color={THEME.accentBlue} size={13} />
              <Text style={sheet.dateBtnText}>
                {startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })}
              </Text>
            </Pressable>
            {showStartPicker && (
              <DateTimePicker
                value={startDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, d) => { setShowStartPicker(false); if (d) setStartDate(d); }}
              />
            )}
          </View>
          <View style={sheet.half}>
            <Text style={sheet.label}>End date</Text>
            <Pressable style={sheet.dateBtn} onPress={() => setShowEndPicker(true)}>
              <Feather name="calendar" color={THEME.textMuted} size={13} />
              <Text style={[sheet.dateBtnText, !endDate && { color: THEME.textMuted }]}>
                {endDate
                  ? endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })
                  : 'Optional'}
              </Text>
            </Pressable>
            {showEndPicker && (
              <DateTimePicker
                value={endDate ?? startDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={startDate}
                onChange={(_, d) => { setShowEndPicker(false); if (d) setEndDate(d); }}
              />
            )}
          </View>
        </View>

        <Text style={sheet.label}>Duration (days) *</Text>
        <TextInput
          value={tripDays}
          onChangeText={setTripDays}
          keyboardType="numeric"
          placeholder="14"
          placeholderTextColor={THEME.textMuted}
          style={sheet.input}
          testID="trip-days-input"
        />
      </View>

      {/* ─── BUDGET ─── */}
      <View style={sheet.section}>
        <Text style={sheet.sectionLabel}>BUDGET & SPENDING STYLE</Text>

        <Text style={sheet.label}>Starting budget ({currency})</Text>
        <TextInput
          value={budget}
          onChangeText={setBudget}
          keyboardType="decimal-pad"
          placeholder="0.00  (you can add more later)"
          placeholderTextColor={THEME.textMuted}
          style={sheet.input}
          testID="trip-budget-input"
        />

        <Text style={sheet.label}>Spending mode</Text>
        <View style={sheet.modeRow}>
          {(
            [
              { key: 'save', emoji: '💰', label: 'Save', hint: 'Tight budget' },
              { key: 'balanced', emoji: '⚖️', label: 'Balanced', hint: 'Normal pace' },
              { key: 'enjoy', emoji: '🎉', label: 'Enjoy', hint: 'Live it up' },
            ] as const
          ).map(({ key, emoji, label, hint }) => (
            <Pressable
              key={key}
              onPress={() => setSpendingMode(key)}
              style={[sheet.modeBtn, spendingMode === key && sheet.modeActive]}
              testID={`spending-mode-${key}`}
            >
              <Text style={sheet.modeEmoji}>{emoji}</Text>
              <Text style={[sheet.modeBtnLabel, spendingMode === key && sheet.modeBtnLabelActive]}>
                {label}
              </Text>
              <Text style={sheet.modeBtnHint}>{hint}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* ─── ACTIONS ─── */}
      <View style={sheet.actions}>
        <Pressable style={sheet.cancelBtn} onPress={onCancel} testID="add-trip-cancel">
          <Text style={sheet.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable style={sheet.saveBtn} onPress={handleSave} testID="add-trip-save">
          <Text style={sheet.saveText}>{isEditing ? 'Save Changes' : 'Create Trip'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Trip Card
// ─────────────────────────────────────────────────────────────────────────
interface TripCardProps {
  trip: Trip;
  isActive: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TripCard({ trip, isActive, onSelect, onEdit, onDelete }: TripCardProps) {
  const status = useMemo(() => getBudgetStatus(trip.totalSpent, trip.budget), [trip]);

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Delete Trip',
      `Delete "${trip.name}"? This will permanently remove all ${trip.expenseCount} expense(s).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: onDelete },
      ],
    );
  }, [trip, onDelete]);

  return (
    <Pressable
      onPress={onSelect}
      style={[card.wrap, isActive && card.wrapActive]}
      testID={`trip-card-${trip.id}`}
    >
      {isActive && (
        <View style={card.activePill}>
          <Text style={card.activePillText}>ACTIVE</Text>
        </View>
      )}

      <View style={card.header}>
        <View style={card.titleWrap}>
          <Text style={card.name} numberOfLines={1}>{trip.name}</Text>
          <View style={card.destRow}>
            <Feather name="map-pin" color={THEME.accentBlue} size={11} />
            <Text style={card.destination} numberOfLines={1}>
              {trip.destination}, {COUNTRY_OPTIONS.find(c => c.code === trip.country)?.name ?? trip.country}
            </Text>
          </View>
        </View>
        <View style={card.actions}>
          <Pressable onPress={onEdit} hitSlop={12} testID={`trip-edit-${trip.id}`}>
            <Feather name="edit-2" color={THEME.accentBlue} size={16} />
          </Pressable>
          <Pressable onPress={handleDelete} hitSlop={12} testID={`trip-delete-${trip.id}`}>
            <Feather name="trash-2" color="#4A2530" size={16} />
          </Pressable>
        </View>
      </View>

      <View style={card.metaRow}>
        <View style={card.metaPill}>
          <Feather name="calendar" color={THEME.textMuted} size={11} />
          <Text style={card.metaText}>{formatDateRange(trip.startDate, trip.endDate)}</Text>
        </View>
        <View style={card.metaPill}>
          <Feather name="clock" color={THEME.textMuted} size={11} />
          <Text style={card.metaText}>{trip.tripDays}d</Text>
        </View>
        <View style={card.metaPill}>
          <Feather name="credit-card" color={THEME.textMuted} size={11} />
          <Text style={card.metaText}>{trip.currency}</Text>
        </View>
        {trip.visitPurpose ? (
          <View style={card.metaPill}>
            <Feather name="briefcase" color={THEME.textMuted} size={11} />
            <Text style={card.metaText} numberOfLines={1}>{trip.visitPurpose}</Text>
          </View>
        ) : null}
      </View>

      <View style={card.divider} />

      <View style={card.statsRow}>
        <View style={card.stat}>
          <Text style={card.statValue}>{formatCurrency(trip.totalSpent, trip.currency)}</Text>
          <Text style={card.statLabel}>Spent</Text>
        </View>
        <View style={card.stat}>
          <Text style={card.statValue}>
            {trip.budget > 0 ? formatCurrency(trip.budget, trip.currency) : '—'}
          </Text>
          <Text style={card.statLabel}>Budget</Text>
        </View>
        <View style={card.stat}>
          <Text style={card.statValue}>{trip.expenseCount}</Text>
          <Text style={card.statLabel}>Expenses</Text>
        </View>
      </View>

      <View style={card.statusRow}>
        <View style={[card.statusDot, { backgroundColor: status.color }]} />
        <Text style={[card.statusText, { color: status.color }]}>{status.label}</Text>
        <Feather name="chevron-right" color={THEME.textMuted} size={14} style={{ marginLeft: 'auto' }} />
      </View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────────────────
interface TripSelectorScreenProps {
  onSelectTrip: (tripId: string) => void;
}

export function TripSelectorScreen({ onSelectTrip }: TripSelectorScreenProps) {
  const { switchTrip, clearTripData, totalSpent, expenses, budget } = useExpenseStore();

  // ── Persisted state ──────────────────────────────────────────────────────
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from AsyncStorage on first mount
  useEffect(() => {
    loadTripsFromStorage().then(({ trips: savedTrips, activeTripId: savedActiveId }) => {
      setTrips(savedTrips);
      setActiveTripId(savedActiveId);
      setIsLoaded(true);
    });
  }, []);

  // ── Sheet state ──────────────────────────────────────────────────────────
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  const showingSheet = showAddSheet || editingTrip !== null;

  // ── Helpers ──────────────────────────────────────────────────────────────
  /**
   * Calls switchTrip in the expense store, which loads this trip's OWN
   * isolated expenses/budget/settings from its per-trip storage slot.
   */
  const switchToTrip = useCallback((trip: Trip) => {
    switchTrip(trip.id, {
      country: trip.country,
      travelLocation: trip.destination,
      visitPurpose: trip.visitPurpose,
      tripDays: trip.tripDays,
      tripStartDate: trip.startDate,
      spendingMode: trip.spendingMode,
      currency: trip.currency,
      budget: trip.budget,
    });
  }, [switchTrip]);

  // ── CRUD handlers — each one updates state + persists ────────────────────
  const handleAddTrip = useCallback(
    (draft: TripDraft) => {
      const newTrip: Trip = {
        ...draft,
        id: Date.now().toString(),
        expenseCount: 0,
        totalSpent: 0,
        createdAt: new Date().toISOString(),
      };
      setTrips((prev) => {
        const updated = [newTrip, ...prev];
        saveTripsToStorage(updated);
        return updated;
      });
      setActiveTripId(newTrip.id);
      saveActiveTripIdToStorage(newTrip.id);
      setShowAddSheet(false);
      switchToTrip(newTrip);
      onSelectTrip(newTrip.id);
    },
    [onSelectTrip, switchToTrip],
  );

  const handleSaveEdit = useCallback(
    (draft: TripDraft) => {
      if (!editingTrip) return;
      const updated: Trip = { ...editingTrip, ...draft };
      setTrips((prev) => {
        const next = prev.map((t) => (t.id === editingTrip.id ? updated : t));
        saveTripsToStorage(next);
        return next;
      });
      setEditingTrip(null);
      if (activeTripId === editingTrip.id) switchToTrip(updated);
    },
    [editingTrip, activeTripId, switchToTrip],
  );

  const handleSelectTrip = useCallback(
    (trip: Trip) => {
      // Persist live stats for the previously active trip before switching,
      // so TripCard shows accurate numbers when the user returns here.
      if (activeTripId && activeTripId !== trip.id) {
        setTrips((prev) => {
          const updated = prev.map((t) =>
            t.id === activeTripId
              ? { ...t, totalSpent, expenseCount: expenses.length, budget }
              : t,
          );
          saveTripsToStorage(updated);
          return updated;
        });
      }
      setActiveTripId(trip.id);
      saveActiveTripIdToStorage(trip.id);
      switchToTrip(trip);
      onSelectTrip(trip.id);
    },
    [activeTripId, budget, expenses.length, onSelectTrip, switchToTrip, totalSpent],
  );

  const handleDeleteTrip = useCallback(
    (id: string) => {
      // Remove the trip's isolated expense/budget data from storage
      clearTripData(id);
      setTrips((prev) => {
        const next = prev.filter((t) => t.id !== id);
        saveTripsToStorage(next);
        return next;
      });
      if (activeTripId === id) {
        setActiveTripId(null);
        saveActiveTripIdToStorage(null);
      }
    },
    [activeTripId, clearTripData],
  );

  // Don't render until storage has loaded — prevents flash of empty state
  if (!isLoaded) {
    return (
      <View style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: THEME.textMuted }}>Loading trips…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      testID="trip-selector-screen"
    >
      <View style={styles.header}>
        <Text style={styles.appName}>ExpenseTracker AI</Text>
        <Text style={styles.headerSub}>
          {trips.length === 0
            ? 'Create a trip to get started'
            : 'Select a trip or create a new one'}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        // automaticallyAdjustKeyboardInsets={true}
      >
        {showAddSheet && (
          <AddTripSheet onCancel={() => setShowAddSheet(false)} onSave={handleAddTrip} />
        )}
        {editingTrip && (
          <AddTripSheet
            initialValues={editingTrip}
            onCancel={() => setEditingTrip(null)}
            onSave={handleSaveEdit}
          />
        )}
        {trips.length === 0 && !showingSheet ? (
          <EmptyState onAdd={() => setShowAddSheet(true)} />
        ) : (
          !showingSheet &&
          trips.map((trip) => {
            // For the active trip, overlay live values from the expense store
            // so the card always reflects real spend — not the stale snapshot.
            const isActive = trip.id === activeTripId;
            const liveTrip: Trip = isActive
              ? { ...trip, totalSpent, expenseCount: expenses.length, budget }
              : trip;
            return (
              <TripCard
                key={trip.id}
                trip={liveTrip}
                isActive={isActive}
                onSelect={() => handleSelectTrip(trip)}
                onEdit={() => setEditingTrip(trip)}
                onDelete={() => handleDeleteTrip(trip.id)}
              />
            );
          })
        )}
      </ScrollView>

      {trips.length > 0 && !showingSheet && (
        <Pressable style={styles.fab} onPress={() => setShowAddSheet(true)} testID="fab-add-trip">
          <Feather name="plus" color="#042317" size={22} />
          <Text style={styles.fabText}>New Trip</Text>
        </Pressable>
      )}
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#0F1E31',
  },
  appName: { color: THEME.text, fontSize: 22, fontWeight: '800' },
  headerSub: { color: THEME.textMuted, marginTop: 4, fontSize: 13 },
  content: {flexGrow: 1, padding: 16, gap: 14 },
  fab: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.accent,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 30,
    shadowColor: THEME.accent,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  fabText: { color: '#042317', fontWeight: '800', fontSize: 14 },
});

const card = StyleSheet.create({
  wrap: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F3453',
    padding: 16,
    gap: 10,
  },
  wrapActive: {
    borderColor: THEME.accent,
    shadowColor: THEME.accent,
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  activePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#042317',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  activePillText: { color: THEME.accent, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  titleWrap: { flex: 1, marginRight: 8 },
  name: { color: THEME.text, fontSize: 17, fontWeight: '800' },
  destRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  destination: { color: THEME.accentBlue, fontSize: 12, fontWeight: '600', flex: 1 },
  actions: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0B1929',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metaText: { color: THEME.textMuted, fontSize: 11 },
  divider: { height: 1, backgroundColor: '#19304A' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: THEME.text, fontWeight: '700', fontSize: 15 },
  statLabel: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '600' },
});

const sheet = StyleSheet.create({
  wrap: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#264364',
    padding: 18,
    gap: 6,
  },
  title: { color: THEME.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  section: {
    gap: 2,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#122030',
    marginTop: 4,
  },
  sectionLabel: {
    color: THEME.accentBlue,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2,
  },
  label: { color: THEME.text, fontWeight: '600', fontSize: 13, marginTop: 8 },
  helper: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  input: {
    backgroundColor: '#0C1A2B',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#28486B',
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 4,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#28486B',
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    backgroundColor: '#0B1929',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  currencyLabel: { color: THEME.textMuted, fontSize: 12 },
  currencyValue: { color: THEME.accentBlue, fontWeight: '800', fontSize: 13 },
  currencyHint: { color: THEME.textMuted, fontSize: 11 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  half: { flex: 1 },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0C1A2B',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#28486B',
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 4,
  },
  dateBtnText: { color: THEME.text, fontSize: 13 },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  modeBtn: {
    flex: 1,
    backgroundColor: '#0C1A2B',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#28486B',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  modeActive: { backgroundColor: '#042317', borderColor: THEME.accent },
  modeEmoji: { fontSize: 16 },
  modeBtnLabel: { color: THEME.textMuted, fontWeight: '700', fontSize: 12 },
  modeBtnLabelActive: { color: THEME.accent },
  modeBtnHint: { color: THEME.textMuted, fontSize: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: {
    flex: 1,
    backgroundColor: THEME.cardSoft,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelText: { color: THEME.text, fontWeight: '700' },
  saveBtn: {
    flex: 2,
    backgroundColor: THEME.accent,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveText: { color: '#042317', fontWeight: '800' },
});

const empty = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  iconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#0B1929',
    borderWidth: 1,
    borderColor: '#1E3859',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { color: THEME.text, fontSize: 20, fontWeight: '800' },
  body: {
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 24,
  },
  cta: {
    backgroundColor: THEME.accent,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
  },
  ctaText: { color: '#042317', fontWeight: '800', fontSize: 15 },
});