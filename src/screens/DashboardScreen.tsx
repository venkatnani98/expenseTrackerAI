import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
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
import { formatCurrency, THEME } from '../constants/expense';
import { useAiInsights } from '../hooks/useAiInsights';
import { usePremium } from '../hooks/usePremium';
import { useExpenseStore } from '../providers/expense-provider';
import {sendChatMessage} from '../utils/ai';
import { calculateTripIntelligence } from '../utils/trip-intelligence';

// ── Constants ─────────────────────────────────────────────────────────────
const FREE_MAX_CHARS   = 100;
const PREMIUM_MAX_CHARS = 600;
const FREE_MAX_PROMPTS  = 1;
const PREMIUM_MAX_PROMPTS = 20;

const CHAT_COUNT_KEY = () => {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return `ai_chat_count_${today}`;
};

// ── Types ─────────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface BudgetSource {
  id: string;
  label: string;
  amount: number;
  addedAt: string;
}

// ── AI Chat Hook ──────────────────────────────────────────────────────────
function useAiChat({
  budget,
  totalSpent,
  expenses,
  settings,
  isPremium,
  tripIntel,
}: {
  budget: number;
  totalSpent: number;
  expenses: any[];
  settings: any;
  isPremium: boolean;
  tripIntel: any;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput]       = useState('');
  const [isSending, setIsSending] = useState(false);
  const [dailyCount, setDailyCount] = useState(0);

  const maxChars   = isPremium ? PREMIUM_MAX_CHARS : FREE_MAX_CHARS;
  const maxPrompts = isPremium ? PREMIUM_MAX_PROMPTS : FREE_MAX_PROMPTS;
  const remaining  = Math.max(0, maxPrompts - dailyCount);

  // Load today's count on mount
  useEffect(() => {
    AsyncStorage.getItem(CHAT_COUNT_KEY()).then((val) => {
      if (val) setDailyCount(Number(val));
    });
  }, []);

  const incrementCount = useCallback(async () => {
    const next = dailyCount + 1;
    setDailyCount(next);
    await AsyncStorage.setItem(CHAT_COUNT_KEY(), String(next));
  }, [dailyCount]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isSending) return;

    if (dailyCount >= maxPrompts) {
      Alert.alert(
        isPremium ? 'Daily limit reached' : 'Free limit reached',
        isPremium
          ? 'You have used all 20 AI chats for today. Resets at midnight.'
          : 'Free users get 1 AI chat per day. Upgrade to Premium for 20 chats/day.',
      );
      return;
    }

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const history = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: text },
      ];

      // Clean, secure call to your own backend
      const reply = await sendChatMessage({
        messages: history,
        budget,
        totalSpent,
        currency: settings.currency,
        expenses,
        settings,
        tripIntel,
      });

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: reply,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      await incrementCount();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'Error reaching server. Try again.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }, [input, isSending, messages, dailyCount, maxPrompts, isPremium, budget, totalSpent, expenses, settings, incrementCount]);

  const clearChat = useCallback(() => {
    Alert.alert('Clear chat', 'Remove all messages?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => setMessages([]) },
    ]);
  }, []);

  return { messages, input, setInput, isSending, sendMessage, clearChat, remaining, maxChars, maxPrompts };
}

// ─────────────────────────────────────────────────────────────────────────
// DashboardScreen
// ─────────────────────────────────────────────────────────────────────────
export function DashboardScreen() {
  // 1. Pull strictly from the global store.
  const { 
    budget, 
    budgetSources, 
    addBudgetSource, 
    removeBudgetSource, 
    totalSpent, 
    expenses, 
    settings 
  } = useExpenseStore();
  
  const { isPremium } = usePremium();
  const animatedProgress = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef<ScrollView>(null);

  // 2. Keep ONLY UI state locally (toggles and form inputs).
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [newFundsLabel, setNewFundsLabel] = useState('');
  const [newFundsAmount, setNewFundsAmount] = useState('');

  // 3. Derive your totals instantly. No useEffects needed.
  const totalBudget = useMemo(
    () => budgetSources.reduce((sum, s) => sum + s.amount, 0),
    [budgetSources],
  );
  const remaining = totalBudget - totalSpent;

  const tripIntel = useMemo(
    () =>
      calculateTripIntelligence({
        budget: totalBudget,
        tripDays: settings.tripDays,
        tripStartDate: settings.tripStartDate,
        spendingMode: settings.spendingMode,
        expenses,
      }),
    [totalBudget, settings.tripDays, settings.tripStartDate, settings.spendingMode, expenses]
  );

  // 4. Dispatch actions directly to the store.
  const handleAddFunds = useCallback(() => {
    const amt = Number(newFundsAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert('Invalid amount', 'Please enter a valid amount.');
      return;
    }
    
    const label = newFundsLabel.trim() || 'Additional funds';
    
    // Store handles all the complex math and saving now.
    addBudgetSource({ label, amount: amt });

    setNewFundsLabel('');
    setNewFundsAmount('');
    setShowAddFunds(false);
  }, [newFundsAmount, newFundsLabel, addBudgetSource]);

  const handleRemoveSource = useCallback((id: string) => {
    Alert.alert('Remove funds', 'Remove this budget source?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', 
        style: 'destructive',
        onPress: () => removeBudgetSource(id),
      },
    ]);
  }, [removeBudgetSource]);

  // ── Progress bar ──────────────────────────────────────────────────────
  const progress = useMemo(() => {
    if (totalBudget <= 0) return 0;
    return Math.min(1, totalSpent / totalBudget);
  }, [totalBudget, totalSpent]);

  useEffect(() => {
    Animated.timing(animatedProgress, { toValue: progress, duration: 450, useNativeDriver: false }).start();
  }, [animatedProgress, progress]);

  const dailyPace = useMemo(() => {
    if (progress >= 1) return 'Over budget';
    if (progress > 0.8) return 'High spending pace';
    if (progress > 0.55) return 'Moderate pace';
    return 'On track';
  }, [progress]);

  const paceColor = useMemo(() => {
    if (progress >= 1) return THEME.danger;
    if (progress > 0.8) return THEME.warning;
    return THEME.accentBlue;
  }, [progress]);

  const progressWidth = animatedProgress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const progressColor = animatedProgress.interpolate({
    inputRange: [0, 0.55, 0.8, 1],
    outputRange: [THEME.accent, THEME.accent, THEME.warning, THEME.danger],
  });

  // ── AI Insights ─────────────────────────────────────────────
  const { suggestions, isLoading, isError, isEnabled, refresh } = useAiInsights();

  // ── AI Chat ───────────────────────────────────────────────────────────
  const {
    messages: chatMessages,
    input: chatInput,
    setInput: setChatInput,
    isSending,
    sendMessage,
    clearChat,
    remaining: promptsLeft,
    maxChars,
    maxPrompts,
  } = useAiChat({ budget: totalBudget, totalSpent, expenses, settings, isPremium, tripIntel });

  // Auto-scroll chat
  useEffect(() => {
    if (chatMessages.length > 0) {
      setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatMessages]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      testID="dashboard-screen"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        // automaticallyAdjustKeyboardInsets={true}
      >

        {/* ── HERO CARD ── */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Remaining Budget</Text>
          <Text style={styles.heroAmount}>{formatCurrency(remaining, settings.currency)}</Text>
          <Text style={styles.heroSub}>
            Spent {formatCurrency(totalSpent, settings.currency)} of{' '}
            {formatCurrency(totalBudget, settings.currency)}
          </Text>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth, backgroundColor: progressColor }]} />
          </View>
          <Text style={[styles.paceText, { color: paceColor }]}>{dailyPace}</Text>
        </View>

        {/* ── BUDGET SOURCES ── */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Budget Sources</Text>
            <Pressable onPress={() => setShowAddFunds((v) => !v)} style={styles.addFundsBtn} testID="add-funds-toggle">
              <Feather name={showAddFunds ? 'minus' : 'plus'} color={THEME.accent} size={14} />
              <Text style={styles.addFundsBtnText}>Add Funds</Text>
            </Pressable>
          </View>

          {budgetSources.length === 0 && !showAddFunds && (
            <Text style={styles.mutedHint}>Tap "Add Funds" to set your trip budget.</Text>
          )}

          {budgetSources.map((source) => (
            <View key={source.id} style={styles.sourceRow} testID={`budget-source-${source.id}`}>
              <View style={styles.sourceIcon}>
                <Feather name="credit-card" color={THEME.accentBlue} size={14} />
              </View>
              <View style={styles.sourceInfo}>
                <Text style={styles.sourceLabel}>{source.label}</Text>
                <Text style={styles.sourceDate}>
                  {new Date(source.addedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </Text>
              </View>
              <Text style={styles.sourceAmount}>{formatCurrency(source.amount, settings.currency)}</Text>
              <Pressable onPress={() => handleRemoveSource(source.id)} hitSlop={12}>
                <Feather name="x" color="#4A2530" size={16} />
              </Pressable>
            </View>
          ))}

          {budgetSources.length > 1 && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatCurrency(totalBudget, settings.currency)}</Text>
            </View>
          )}

          {showAddFunds && (
            <View style={styles.addFundsForm} testID="add-funds-form">
              <Text style={styles.formHint}>Where is this money coming from?</Text>
              <TextInput value={newFundsLabel} onChangeText={setNewFundsLabel} placeholder='e.g. "Bank transfer", "Cash"' placeholderTextColor={THEME.textMuted} style={styles.fundsInput} testID="funds-label-input" />
              <TextInput value={newFundsAmount} onChangeText={setNewFundsAmount} keyboardType="decimal-pad" placeholder={`Amount (${settings.currency})`} placeholderTextColor={THEME.textMuted} style={styles.fundsInput} testID="funds-amount-input" />
              <View style={styles.fundsActions}>
                <Pressable onPress={() => setShowAddFunds(false)} style={styles.fundsCancelBtn} testID="add-funds-cancel">
                  <Text style={styles.fundsCancelText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={handleAddFunds} style={styles.fundsSaveBtn} testID="add-funds-save">
                  <Text style={styles.fundsSaveText}>Add to Budget</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* ── AI TRAVEL ADVISOR (insights) ── */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>AI Travel Advisor</Text>
            {isEnabled && expenses.length > 0 && !isLoading && (
              <Pressable onPress={refresh} style={styles.refreshBtn} testID="dashboard-ai-refresh">
                <Text style={styles.refreshBtnText}>↻ Refresh</Text>
              </Pressable>
            )}
          </View>
          {!isEnabled && <Text style={styles.tipDescription}>AI suggestions are turned off in Settings.</Text>}
          {isEnabled && expenses.length === 0 && <Text style={styles.tipDescription}>Add expenses to get personalised AI suggestions.</Text>}
          {isLoading && <Text style={styles.tipDescription}>Generating smart suggestions…</Text>}
          {isError && !isLoading && <Text style={[styles.tipDescription, { color: '#ff6b6b' }]}>Could not load suggestions. Tap Refresh to try again.</Text>}
          {!isLoading && suggestions.map((tip) => (
            <Pressable key={tip.id} style={styles.tipCard} testID={`dashboard-tip-${tip.id}`}>
              <Text style={styles.tipTitle}>{tip.title}</Text>
              <Text style={styles.tipDescription}>{tip.description}</Text>
            </Pressable>
          ))}
        </View>

        {/* ── AI CHAT ── */}
        <View style={styles.sectionCard}>

          {/* Header */}
          <View style={styles.sectionHeader}>
            <View style={styles.chatTitleRow}>
              <View style={styles.chatBadge}>
                <Feather name="message-circle" color={THEME.accent} size={13} />
              </View>
              <Text style={styles.sectionTitle}>Ask About Your Trip</Text>
            </View>
            <View style={styles.chatHeaderActions}>
              {/* Prompt counter */}
              <View style={[styles.counterBadge, promptsLeft === 0 && styles.counterBadgeEmpty]}>
                <Text style={[styles.counterText, promptsLeft === 0 && styles.counterTextEmpty]}>
                  {promptsLeft}/{maxPrompts}
                </Text>
              </View>
              {/* Clear button */}
              {chatMessages.length > 0 && (
                <Pressable onPress={clearChat} style={styles.clearBtn}>
                  <Feather name="trash-2" color={THEME.danger} size={13} />
                </Pressable>
              )}
            </View>
          </View>

          {/* Tier hint */}
          {!isPremium && (
            <View style={styles.freeTierBanner}>
              <Feather name="lock" color={THEME.warning} size={12} />
              <Text style={styles.freeTierText}>
                Free: {FREE_MAX_PROMPTS} prompt/day · {FREE_MAX_CHARS} chars — Upgrade for 20 chats &amp; 600 chars
              </Text>
            </View>
          )}

           {/* Messages */}
          {chatMessages.length > 0 && (
            <ScrollView
              ref={chatScrollRef}
              style={styles.chatScroll}
              contentContainerStyle={styles.chatScrollContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
            >
              {chatMessages.map((msg) => (
                <View
                  key={msg.id}
                  style={[styles.bubble, msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant]}
                  testID={`chat-msg-${msg.id}`}
                >
                  {msg.role === 'assistant' && (
                    <View style={styles.assistantLabel}>
                      <Feather name="cpu" color={THEME.accent} size={10} />
                      <Text style={styles.assistantLabelText}>AI Advisor</Text>
                    </View>
                  )}
                  <Text style={[styles.bubbleText, msg.role === 'user' && styles.bubbleTextUser]}>
                    {msg.content}
                  </Text>
                </View>
              ))}
              {isSending && (
                <View style={[styles.bubble, styles.bubbleAssistant]}>
                  <View style={styles.assistantLabel}>
                    <Feather name="cpu" color={THEME.accent} size={10} />
                    <Text style={styles.assistantLabelText}>AI Advisor</Text>
                  </View>
                  <View style={styles.typingDots}>
                    <ActivityIndicator size="small" color={THEME.accent} />
                    <Text style={styles.typingText}>Thinking…</Text>
                  </View>
                </View>
              )}
            </ScrollView>
          )}
 
          {/* Empty state */}
          {chatMessages.length === 0 && (
            <View style={styles.chatEmptyState}>
              <Text style={styles.chatEmptyTitle}>Ask me anything about your trip</Text>
              <Text style={styles.chatEmptySubtitle}>
                "Am I on track with my budget?" · "Where am I overspending?" · "How much can I spend daily?"
              </Text>
            </View>
          )}

        <View style={styles.chatInputRow}>
          <View style={styles.chatInputWrap}>
            <TextInput
              value={chatInput}
              onChangeText={(t) => setChatInput(t.slice(0, maxChars))}
              placeholder={
                promptsLeft === 0
                  ? 'Daily limit reached…'
                  : `Ask about your trip… (${maxChars} chars)`
              }
              placeholderTextColor={THEME.textMuted}
              style={styles.chatInput}
              multiline
              maxLength={maxChars}
              editable={promptsLeft > 0 && !isSending}
              testID="chat-input"
            />
            {chatInput.length > 0 && (
              <Text style={[
                styles.charCount,
                chatInput.length >= maxChars * 0.9 && styles.charCountWarn,
              ]}>
                {chatInput.length}/{maxChars}
              </Text>
            )}
          </View>
          <Pressable
            onPress={sendMessage}
            disabled={!chatInput.trim() || isSending || promptsLeft === 0}
            style={[
              styles.sendBtn,
              (!chatInput.trim() || isSending || promptsLeft === 0) && styles.sendBtnDisabled,
            ]}
            testID="chat-send-btn"
          >
            {isSending
              ? <ActivityIndicator size="small" color="#042317" />
              : <Feather name="send" color="#042317" size={16} />
            }
          </Pressable>
        </View>
 
        </View>
 
      </ScrollView>
 
      <BannerAdFooter />
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  content: { padding: 16, gap: 14 },

  // Hero
  heroCard: { backgroundColor: THEME.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#1F3453' },
  heroTitle: { color: THEME.textMuted, fontWeight: '600' },
  heroAmount: { color: THEME.text, fontSize: 34, fontWeight: '800', marginTop: 8 },
  heroSub: { color: THEME.textMuted, marginTop: 6 },
  progressTrack: { marginTop: 14, height: 10, borderRadius: 20, backgroundColor: '#102135', overflow: 'hidden' },
  progressFill: { height: 10 },
  paceText: { fontWeight: '600', marginTop: 10 },

  // Section cards
  sectionCard: { backgroundColor: THEME.cardSoft, borderRadius: 16, padding: 14, gap: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: THEME.text, fontWeight: '700' },

  // Budget sources
  addFundsBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#042317', borderWidth: 1, borderColor: THEME.accent },
  addFundsBtnText: { color: THEME.accent, fontSize: 12, fontWeight: '700' },
  mutedHint: { color: THEME.textMuted, fontSize: 13 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: THEME.card, borderRadius: 10, padding: 10 },
  sourceIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#0B1929', alignItems: 'center', justifyContent: 'center' },
  sourceInfo: { flex: 1 },
  sourceLabel: { color: THEME.text, fontWeight: '600', fontSize: 13 },
  sourceDate: { color: THEME.textMuted, fontSize: 11, marginTop: 1 },
  sourceAmount: { color: THEME.text, fontWeight: '700', fontSize: 14 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#1A3050' },
  totalLabel: { color: THEME.textMuted, fontWeight: '600' },
  totalValue: { color: THEME.accent, fontWeight: '800', fontSize: 15 },
  addFundsForm: { backgroundColor: THEME.card, borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: '#264364' },
  formHint: { color: THEME.textMuted, fontSize: 12 },
  fundsInput: { backgroundColor: '#0C1A2B', borderRadius: 10, borderWidth: 1, borderColor: '#28486B', color: THEME.text, paddingHorizontal: 12, paddingVertical: 10 },
  fundsActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  fundsCancelBtn: { flex: 1, backgroundColor: THEME.cardSoft, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  fundsCancelText: { color: THEME.text, fontWeight: '700' },
  fundsSaveBtn: { flex: 2, backgroundColor: THEME.accent, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  fundsSaveText: { color: '#042317', fontWeight: '800' },

  // AI Insights
  refreshBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#0C1A2B', borderWidth: 1, borderColor: '#264364' },
  refreshBtnText: { color: THEME.accentBlue, fontSize: 12, fontWeight: '600' },
  tipCard: { borderRadius: 12, backgroundColor: '#0C1A2B', borderWidth: 1, borderColor: '#1E3859', padding: 12, gap: 5 },
  tipTitle: { color: THEME.text, fontWeight: '700' },
  tipDescription: { color: THEME.textMuted },

  // Chat — header
  chatTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatBadge: { width: 26, height: 26, borderRadius: 8, backgroundColor: '#042317', borderWidth: 1, borderColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  chatHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counterBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: '#042317', borderWidth: 1, borderColor: THEME.accent },
  counterBadgeEmpty: { borderColor: '#3C1C24', backgroundColor: '#1A0A0D' },
  counterText: { color: THEME.accent, fontSize: 11, fontWeight: '700' },
  counterTextEmpty: { color: THEME.danger },
  clearBtn: { padding: 6, borderRadius: 8, backgroundColor: '#1A0A0D', borderWidth: 1, borderColor: '#3C1C24' },

  // Free tier banner
  freeTierBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1A1000', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: '#3D2E00' },
  freeTierText: { color: THEME.warning, fontSize: 11, flex: 1 },

  // Chat messages
  chatScroll: { maxHeight: 280 },
  chatScrollContent: { gap: 8, paddingVertical: 4 },
  bubble: { borderRadius: 14, padding: 12, maxWidth: '88%', gap: 4 },
  bubbleUser: { backgroundColor: THEME.accent, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleAssistant: { backgroundColor: THEME.card, alignSelf: 'flex-start', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#1E3859' },
  bubbleText: { color: THEME.textMuted, fontSize: 13, lineHeight: 19 },
  bubbleTextUser: { color: '#042317', fontWeight: '600' },
  assistantLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  assistantLabelText: { color: THEME.accent, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  typingDots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { color: THEME.textMuted, fontSize: 12 },

  // Chat empty state
  chatEmptyState: { alignItems: 'center', paddingVertical: 16, gap: 6 },
  chatEmptyTitle: { color: THEME.text, fontWeight: '700', fontSize: 14 },
  chatEmptySubtitle: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 8 },

  // Chat input
  chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  chatInputWrap: { flex: 1, position: 'relative' },
  chatInput: { backgroundColor: THEME.card, borderRadius: 14, borderWidth: 1, borderColor: '#264364', color: THEME.text, paddingHorizontal: 14, paddingVertical: 10, paddingRight: 44, fontSize: 13, maxHeight: 100 },
  charCount: { position: 'absolute', bottom: 8, right: 10, color: THEME.textMuted, fontSize: 10 },
  charCountWarn: { color: THEME.warning },
  sendBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { opacity: 0.4 },
});