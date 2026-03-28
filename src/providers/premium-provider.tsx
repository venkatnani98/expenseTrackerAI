// src/providers/premium-provider.tsx
//
// Full RevenueCat SDK integration.
// Wraps the whole app so any screen can call usePremium().
//
// ── REQUIRED SETUP BEFORE THIS WORKS ───────────────────────────────────────
// 1. npm install --save react-native-purchases react-native-purchases-ui
// 2. Android: see android-revenuecat-setup.md in the project root
// 3. RevenueCat dashboard:
//    - Create entitlement ID:  "ExpenseTrackerAI Pro"
//    - Create products:        identifier "monthly"  and  "lifetime"
//    - Create an Offering, attach both packages, set it as Default
// ────────────────────────────────────────────────────────────────────────────

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Alert, Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  type CustomerInfo,
  type PurchasesPackage,
  type PurchasesOffering,
  PACKAGE_TYPE,
} from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';

// ── API Keys ──────────────────────────────────────────────────────────────
// You currently have a single test key. When you go to production you will
// receive a separate Google (goog_xxx) key and Apple (appl_xxx) key from
// the RevenueCat dashboard — replace the placeholders below.
const RC_ANDROID_KEY = 'goog_hIHkWIiYxtSIhENtDtDqyRmaGlY';
const RC_IOS_KEY     = 'appl_REPLACE_WITH_IOS_KEY_WHEN_READY';

// ── Entitlement identifier (must match RevenueCat dashboard exactly) ──────
export const ENTITLEMENT_ID = 'ExpenseTrackerAI Pro';

// ── Context shape ─────────────────────────────────────────────────────────
export interface PremiumContextValue {
  // State
  isPremium:     boolean;
  isLoading:     boolean;
  isBuying:      boolean;
  isRestoring:   boolean;
  customerInfo:  CustomerInfo | null;
  offering:      PurchasesOffering | null;
  error:         string | null;

  // Convenience typed products
  monthlyPackage:  PurchasesPackage | null;
  lifetimePackage: PurchasesPackage | null;

  // Actions
  purchaseMonthly:          () => Promise<void>;
  purchaseLifetime:         () => Promise<void>;
  purchasePackage:          (pkg: PurchasesPackage) => Promise<void>;
  restore:                  () => Promise<void>;
  presentPaywall:           () => Promise<PAYWALL_RESULT>;
  presentPaywallIfNeeded:   () => Promise<PAYWALL_RESULT>;
  presentCustomerCenter:    () => Promise<void>;
  refreshCustomerInfo:      () => Promise<void>;
}

const PremiumContext = createContext<PremiumContextValue | null>(null);

// ── Helper ────────────────────────────────────────────────────────────────
function checkEntitlement(info: CustomerInfo | null): boolean {
  if (!info) return false;
  return !!info.entitlements.active[ENTITLEMENT_ID];
}

// ─────────────────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────────────────
export function PremiumProvider({ children }: { children: ReactNode }) {
  const [isLoading,   setIsLoading]   = useState(true);
  const [isBuying,    setIsBuying]    = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [offering,    setOffering]    = useState<PurchasesOffering | null>(null);
  const [error,       setError]       = useState<string | null>(null);

  const isPremium = useMemo(() => checkEntitlement(customerInfo), [customerInfo]);

  // ── 1. Configure SDK + load data on mount ──────────────────────────────
  useEffect(() => {
    let removed = false;

    (async () => {
      try {
        Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.VERBOSE : LOG_LEVEL.ERROR);

        const apiKey = Platform.OS === 'ios' ? RC_IOS_KEY : RC_ANDROID_KEY;
        Purchases.configure({ apiKey });

        const [info, offerings] = await Promise.all([
          Purchases.getCustomerInfo(),
          Purchases.getOfferings(),
        ]);

        if (removed) return;
        setCustomerInfo(info);
        setOffering(offerings.current ?? null);
      } catch (e: any) {
        if (!removed) {
          console.error('[RC] init error', e?.message);
          setError(e?.message ?? 'Could not load purchase info');
        }
      } finally {
        if (!removed) setIsLoading(false);
      }
    })();

    // 2. Listen for OS-level changes (renewals, cancellations, etc.)
    const listener = Purchases.addCustomerInfoUpdateListener((info) => {
      setCustomerInfo(info);
    });

    return () => {
      removed = true;
      listener.remove();
    };
  }, []);

  // ── Derived packages (matched by identifier set in RC dashboard) ────────
 const monthlyPackage = useMemo(
  () => offering?.availablePackages.find((p) => p.packageType === PACKAGE_TYPE.MONTHLY) ?? null,
  [offering],
);
const lifetimePackage = useMemo(
  () => offering?.availablePackages.find((p) => p.packageType === PACKAGE_TYPE.LIFETIME) ?? null,
  [offering],
);

  // ── Core purchase ───────────────────────────────────────────────────────
  const purchasePackage = useCallback(async (pkg: PurchasesPackage) => {
    setIsBuying(true);
    setError(null);
    try {
      const { customerInfo: updated } = await Purchases.purchasePackage(pkg);
      setCustomerInfo(updated);
      if (checkEntitlement(updated)) {
        Alert.alert('🎉 Premium Unlocked!', 'Thank you for supporting ExpenseTracker AI!');
      }
    } catch (e: any) {
      if (!e.userCancelled) {
        const msg = e?.message ?? 'Purchase failed. Please try again.';
        setError(msg);
        Alert.alert('Purchase Failed', msg);
      }
    } finally {
      setIsBuying(false);
    }
  }, []);

  const purchaseMonthly = useCallback(async () => {
    if (!monthlyPackage) {
      Alert.alert('Not available', 'Monthly plan is not available right now. Try again shortly.');
      return;
    }
    await purchasePackage(monthlyPackage);
  }, [monthlyPackage, purchasePackage]);

  const purchaseLifetime = useCallback(async () => {
    if (!lifetimePackage) {
      Alert.alert('Not available', 'Lifetime plan is not available right now. Try again shortly.');
      return;
    }
    await purchasePackage(lifetimePackage);
  }, [lifetimePackage, purchasePackage]);

  // ── Restore ─────────────────────────────────────────────────────────────
  const restore = useCallback(async () => {
    setIsRestoring(true);
    setError(null);
    try {
      const restoredInfo = await Purchases.restorePurchases();
      setCustomerInfo(restoredInfo);
      if (checkEntitlement(restoredInfo)) {
        Alert.alert('✅ Restored!', 'Your premium access has been restored.');
      } else {
        Alert.alert('Nothing to restore', 'No active purchases were found for this account.');
      }
    } catch (e: any) {
      const msg = e?.message ?? 'Restore failed. Please try again.';
      setError(msg);
      Alert.alert('Restore Failed', msg);
    } finally {
      setIsRestoring(false);
    }
  }, []);

  // ── Native Paywall (designed in RC dashboard, no code UI needed) ─────────
  const presentPaywall = useCallback(async (): Promise<PAYWALL_RESULT> => {
    const result = await RevenueCatUI.presentPaywall({ displayCloseButton: true });
    // Always refresh after paywall closes so state is accurate
    try { setCustomerInfo(await Purchases.getCustomerInfo()); } catch {}
    return result;
  }, []);

  // Only shows paywall when user is NOT already premium
  const presentPaywallIfNeeded = useCallback(async (): Promise<PAYWALL_RESULT> => {
    const result = await RevenueCatUI.presentPaywallIfNeeded({
      requiredEntitlementIdentifier: ENTITLEMENT_ID,
      displayCloseButton: true,
    });
    try { setCustomerInfo(await Purchases.getCustomerInfo()); } catch {}
    return result;
  }, []);

  // ── Customer Center (cancel, refund, manage subscription) ───────────────
  // Works on iOS and Android — requires react-native-purchases-ui >= 8.7.0
  const presentCustomerCenter = useCallback(async () => {
    try {
      await RevenueCatUI.presentCustomerCenter();
      // Refresh in case user made changes (e.g. cancelled)
      setCustomerInfo(await Purchases.getCustomerInfo());
    } catch (e: any) {
      console.warn('[RC] CustomerCenter error:', e?.message);
    }
  }, []);

  // ── Manual refresh ───────────────────────────────────────────────────────
  const refreshCustomerInfo = useCallback(async () => {
    try {
      setCustomerInfo(await Purchases.getCustomerInfo());
    } catch (e: any) {
      console.warn('[RC] refreshCustomerInfo error:', e?.message);
    }
  }, []);

  // ── Memoised context value ───────────────────────────────────────────────
  const value = useMemo<PremiumContextValue>(
    () => ({
      isPremium,
      isLoading,
      isBuying,
      isRestoring,
      customerInfo,
      offering,
      error,
      monthlyPackage,
      lifetimePackage,
      purchaseMonthly,
      purchaseLifetime,
      purchasePackage,
      restore,
      presentPaywall,
      presentPaywallIfNeeded,
      presentCustomerCenter,
      refreshCustomerInfo,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isPremium, isLoading, isBuying, isRestoring, customerInfo, offering, error,
     monthlyPackage, lifetimePackage],
  );

  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

// ── Direct context export (consumed by usePremium hook) ───────────────────
export { PremiumContext };