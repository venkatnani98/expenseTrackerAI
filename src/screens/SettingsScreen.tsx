// src/screens/SettingsScreen.tsx
// Changes vs previous version:
//  - PremiumCard: "Manage Subscription" button added (calls presentCustomerCenter)
//  - monthlyProduct / lifetimeProduct now come from usePremium() as before,
//    but the values are sourced from the real RevenueCat SDK prices
//  - Everything else is identical
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { formatCategoryLabel, THEME } from '../constants/expense';
import { usePremium } from '../hooks/usePremium';
import { useExpenseStore } from '../providers/expense-provider';
import { exportTripToCSV } from '../utils/exportTrip';

// ─────────────────────────────────────────────────────────────────────────
// Premium Card
// ─────────────────────────────────────────────────────────────────────────
function PremiumCard() {
  const {
    isPremium,
    isLoading,
    isBuying,
    isRestoring,
    monthlyProduct,
    lifetimeProduct,
    purchaseMonthly,
    purchaseLifetime,
    restore,
    presentCustomerCenter,
    error,
  } = usePremium();

  const monthlyPrice  = monthlyProduct?.localizedPrice  ?? '$2.00';
  const lifetimePrice = lifetimeProduct?.localizedPrice ?? '$9.00';

  if (isLoading) {
    return (
      <View style={premiumStyles.card}>
        <ActivityIndicator color={THEME.accent} />
      </View>
    );
  }

  // ── Already premium ──
  if (isPremium) {
    return (
      <View style={[premiumStyles.card, premiumStyles.cardUnlocked]}>
        <View style={premiumStyles.unlockedBadge}>
          <MaterialIcons name="verified-user" color={THEME.accent} size={20} />
          <Text style={premiumStyles.unlockedBadgeText}>Premium Active</Text>
        </View>
        <Text style={premiumStyles.unlockedTitle}>Premium Unlocked ✓</Text>
        <View style={premiumStyles.featureList}>
          {['No banner or interstitial ads', 'Unlimited daily expense entries', 'Unlimited custom categories'].map(
            (text) => (
              <View key={text} style={premiumStyles.featureRow}>
                <Feather name="check-circle" color={THEME.accent} size={14} />
                <Text style={premiumStyles.featureText}>{text}</Text>
              </View>
            ),
          )}
        </View>

        {/* Customer Center — lets users manage / cancel their subscription */}
        <Pressable
          style={premiumStyles.manageBtn}
          onPress={presentCustomerCenter}
          testID="manage-subscription-btn"
        >
          <Feather name="settings" color={THEME.accentBlue} size={14} />
          <Text style={premiumStyles.manageBtnText}>Manage Subscription</Text>
        </Pressable>

        <Text style={premiumStyles.unlockedSub}>Thank you for supporting the app!</Text>
      </View>
    );
  }

  // ── Not premium ──
  return (
    <View style={premiumStyles.card}>
      <View style={premiumStyles.header}>
        <View style={premiumStyles.crownWrap}>
          <MaterialIcons name="emoji-events" color="#F5C842" size={22} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={premiumStyles.title}>Unlock Premium</Text>
          <Text style={premiumStyles.subtitle}>Remove limits. Remove ads.</Text>
        </View>
      </View>

      <View style={premiumStyles.featureList}>
        {[
            'No ads — clean, distraction-free experience',
            'Unlimited expense tracking — no daily limits',
            'Create custom categories your way',
            'Ask AI anytime — get insights and smarter spending suggestions (20 chats (600 chars))'
          ].map(
          (text) => (
            <View key={text} style={premiumStyles.featureRow}>
              <Feather name="zap" color={THEME.accent} size={14} />
              <Text style={premiumStyles.featureText}>{text}</Text>
            </View>
          ),
        )}
      </View>

      {error ? <Text style={premiumStyles.errorText}>{error}</Text> : null}

      {/* Monthly */}
      <Pressable
        style={[premiumStyles.buyBtnSecondary, (isBuying || isRestoring) && premiumStyles.buyBtnDisabled]}
        onPress={purchaseMonthly}
        disabled={isBuying || isRestoring}
        testID="premium-monthly-button"
      >
        {isBuying ? (
          <ActivityIndicator color={THEME.accent} size="small" />
        ) : (
          <View>
            <Text style={premiumStyles.buyBtnSecondaryTitle}>{monthlyPrice} / month</Text>
            <Text style={premiumStyles.buyBtnSecondarySubtitle}>Cancel anytime</Text>
          </View>
        )}
      </Pressable>

      {/* Lifetime */}
      <Pressable
        style={[premiumStyles.buyBtn, (isBuying || isRestoring) && premiumStyles.buyBtnDisabled]}
        onPress={purchaseLifetime}
        disabled={isBuying || isRestoring}
        testID="premium-lifetime-button"
      >
        {isBuying ? (
          <ActivityIndicator color="#042317" size="small" />
        ) : (
          <View style={{ alignItems: 'center' }}>
            <Text style={premiumStyles.buyBtnText}>{lifetimePrice} — Lifetime Access</Text>
            <Text style={premiumStyles.buyBtnBadge}>BEST VALUE</Text>
          </View>
        )}
      </Pressable>

      {/* Restore */}
      <Pressable
        onPress={restore}
        disabled={isBuying || isRestoring}
        style={premiumStyles.restoreBtn}
        testID="premium-restore-button"
      >
        {isRestoring ? (
          <ActivityIndicator color={THEME.textMuted} size="small" />
        ) : (
          <Text style={premiumStyles.restoreBtnText}>Restore Purchase</Text>
        )}
      </Pressable>

      <Text style={premiumStyles.legalText}>
        Monthly subscription auto-renews unless cancelled 24hrs before renewal.
        Lifetime is a one-time non-consumable purchase. Payment via your store account.
      </Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Settings Screen
// ─────────────────────────────────────────────────────────────────────────
export function SettingsScreen() {
  const { settings, updateSettings, addCategory, updateCategory, removeCategory, expenses, budget } =
    useExpenseStore();
  const { isPremium } = usePremium();

  // ── Export ──────────────────────────────────────────────────────────────
  const [isExporting,  setIsExporting]  = useState(false);
  const [exportStatus, setExportStatus] = useState<'idle' | 'done' | 'error'>('idle');

  const handleExport = useCallback(async () => {
    if (expenses.length === 0) return;
    setIsExporting(true);
    setExportStatus('idle');
    try {
      await exportTripToCSV({
        tripName: settings.travelLocation || 'My Trip',
        expenses,
        budget,
        currency: settings.currency,
      });
      setExportStatus('done');
    } catch {
      setExportStatus('error');
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportStatus('idle'), 3000);
    }
  }, [expenses, budget, settings]);

  // ── Categories ───────────────────────────────────────────────────────────
  const [newCategory, setNewCategory] = useState('');
  const [editingCategoryIndex, setEditingCategoryIndex] = useState<number | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState('');
  const canAddCategory = useMemo(() => newCategory.trim().length > 0, [newCategory]);

  const onAddCategory = useCallback(() => {
    const value = newCategory.trim().toLowerCase();
    if (!value) return;
    if (settings.categories.includes(value)) { Alert.alert('Category exists', 'This category already exists.'); return; }
    addCategory(value);
    setNewCategory('');
  }, [newCategory, settings.categories, addCategory]);

  const onSaveEditCategory = useCallback(() => {
    if (editingCategoryIndex === null) return;
    const normalized = editingCategoryValue.trim().toLowerCase();
    if (!normalized) return;
    updateCategory(editingCategoryIndex, normalized);
    setEditingCategoryIndex(null);
  }, [editingCategoryIndex, editingCategoryValue, updateCategory]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>

        {/* ── PREMIUM ── */}
        <PremiumCard />

        {/* ── AI SUGGESTIONS ── */}
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchLabel}>
              <Text style={styles.sectionTitle}>AI Suggestions</Text>
              <Text style={styles.sectionSub}>Personalised spending advice powered by Claude</Text>
            </View>
            <Switch
              value={settings.aiSuggestionsEnabled}
              onValueChange={(val) => updateSettings({ aiSuggestionsEnabled: val })}
              trackColor={{ false: '#1A2C44', true: THEME.accent }}
              thumbColor={settings.aiSuggestionsEnabled ? '#042317' : THEME.textMuted}
            />
          </View>
        </View>

        {/* ── EXPORT ── */}
        <View style={styles.card}>
          <View style={styles.exportRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Export Expenses</Text>
              <Text style={styles.sectionSub}>Share all expenses as a CSV spreadsheet</Text>
            </View>
            <Pressable
              onPress={handleExport}
              disabled={isExporting || expenses.length === 0}
              style={[styles.exportBtn, (isExporting || expenses.length === 0) && { opacity: 0.4 }]}
              testID="export-csv-btn"
            >
              {isExporting ? (
                <ActivityIndicator color="#042317" size="small" />
              ) : exportStatus === 'done' ? (
                <><Feather name="check" color="#042317" size={16} /><Text style={styles.exportBtnText}>Shared!</Text></>
              ) : exportStatus === 'error' ? (
                <><Feather name="alert-circle" color="#042317" size={16} /><Text style={styles.exportBtnText}>Failed</Text></>
              ) : (
                <><Feather name="share-2" color="#042317" size={16} /><Text style={styles.exportBtnText}>Export CSV</Text></>
              )}
            </Pressable>
          </View>
          <Text style={styles.exportHint}>
            {expenses.length === 0
              ? 'Add expenses to enable export.'
              : `${expenses.length} expense${expenses.length !== 1 ? 's' : ''} · ${settings.currency}`}
          </Text>
        </View>

        {/* ── CATEGORIES ── */}
        {isPremium ? <View style={styles.card}>
          <Text style={styles.sectionTitle}>Expense Categories</Text>
          <Text style={styles.sectionSub}>Customise the categories shown when adding expenses</Text>

          <View style={styles.newCategoryRow}>
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Add new category…"
              placeholderTextColor={THEME.textMuted}
              style={[styles.input, { flex: 1 }]}
              onSubmitEditing={onAddCategory}
              returnKeyType="done"
            />
            <Pressable
              onPress={onAddCategory}
              disabled={!canAddCategory}
              style={[styles.addButton, { opacity: canAddCategory ? 1 : 0.4 }]}
              testID="add-category-btn"
            >
              <Feather name="plus" color="#042317" size={22} />
            </Pressable>
          </View>

          <View style={styles.categoryList}>
            {settings.categories.map((cat, index) => (
              <View key={cat} style={styles.categoryItemRow}>
                {editingCategoryIndex === index ? (
                  <>
                    <TextInput
                      value={editingCategoryValue}
                      onChangeText={setEditingCategoryValue}
                      style={[styles.input, { flex: 1, paddingVertical: 8 }]}
                      autoFocus
                      onSubmitEditing={onSaveEditCategory}
                      returnKeyType="done"
                    />
                    <Pressable onPress={onSaveEditCategory} style={styles.saveInlineBtn}>
                      <Text style={styles.saveInlineText}>Save</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text style={styles.categoryLabel}>{formatCategoryLabel(cat)}</Text>
                    <View style={styles.categoryActions}>
                      <TouchableOpacity
                        onPress={() => { setEditingCategoryIndex(index); setEditingCategoryValue(cat); }}
                        hitSlop={10}
                      >
                        <Feather name="edit-2" color={THEME.accentBlue} size={16} />
                      </TouchableOpacity>
                      {settings.categories.length > 1 && (
                        <TouchableOpacity onPress={() => removeCategory(cat)} hitSlop={10}>
                          <Feather name="trash-2" color={THEME.danger} size={16} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                )}
              </View>
            ))}
          </View>
        </View> : null}

      </ScrollView>
    </View>
  );
}

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────
const premiumStyles = StyleSheet.create({
  card: { backgroundColor: '#0A1929', borderRadius: 18, borderWidth: 1.5, borderColor: '#1E3A5F', padding: 18, gap: 14 },
  cardUnlocked: { borderColor: THEME.accent, backgroundColor: '#071A10' },
  unlockedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#0D2A1A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: THEME.accent },
  unlockedBadgeText: { color: THEME.accent, fontWeight: '700', fontSize: 12 },
  unlockedTitle: { color: THEME.text, fontWeight: '800', fontSize: 17 },
  unlockedSub: { color: THEME.textMuted, lineHeight: 20, fontSize: 13 },
  manageBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: '#0B1929', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#1E3859' },
  manageBtnText: { color: THEME.accentBlue, fontWeight: '600', fontSize: 13 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  crownWrap: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#1A1200', borderWidth: 1, borderColor: '#4A3800', justifyContent: 'center', alignItems: 'center' },
  title: { color: THEME.text, fontWeight: '800', fontSize: 17 },
  subtitle: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  featureList: { gap: 8, borderTopWidth: 1, borderTopColor: '#1E3A5F', borderBottomWidth: 1, borderBottomColor: '#1E3A5F', paddingVertical: 12 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { color: THEME.textMuted, fontSize: 13 },
  errorText: { color: '#ff6b6b', fontSize: 13, textAlign: 'center' },
  buyBtn: { backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  buyBtnDisabled: { opacity: 0.6 },
  buyBtnText: { color: '#042317', fontWeight: '800', fontSize: 15 },
  buyBtnSecondary: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', minHeight: 56, borderWidth: 1.5, borderColor: THEME.accent, backgroundColor: 'transparent' },
  buyBtnSecondaryTitle: { color: THEME.accent, fontWeight: '800', fontSize: 15, textAlign: 'center' },
  buyBtnSecondarySubtitle: { color: THEME.textMuted, fontSize: 11, textAlign: 'center', marginTop: 2 },
  buyBtnBadge: { color: '#042317', fontSize: 10, fontWeight: '800', marginTop: 3, backgroundColor: '#0a9e7a', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  restoreBtn: { alignItems: 'center', paddingVertical: 6, minHeight: 32, justifyContent: 'center' },
  restoreBtnText: { color: THEME.accentBlue, fontSize: 13, fontWeight: '600' },
  legalText: { color: THEME.textMuted, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: THEME.card, borderRadius: 14, padding: 16, gap: 12 },
  sectionTitle: { color: THEME.text, fontWeight: '800', fontSize: 16 },
  sectionSub: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchLabel: { flex: 1, marginRight: 12 },
  input: { backgroundColor: '#0F1E31', borderRadius: 10, borderWidth: 1, borderColor: '#28486B', padding: 12, color: THEME.text },
  newCategoryRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  addButton: { backgroundColor: THEME.accent, padding: 10, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  categoryList: { gap: 8 },
  categoryItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.cardSoft, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 10 },
  categoryLabel: { color: THEME.text, fontSize: 14 },
  categoryActions: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  saveInlineBtn: { backgroundColor: THEME.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  saveInlineText: { color: '#042317', fontWeight: '700' },
  exportRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: THEME.accent, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, minWidth: 110, justifyContent: 'center' },
  exportBtnText: { color: '#042317', fontWeight: '800', fontSize: 13 },
  exportHint: { color: THEME.textMuted, fontSize: 12 },
});