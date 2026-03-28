// src/hooks/usePremium.ts
//
// Drop-in replacement for the old usePremium hook.
// The shape is kept backward-compatible with the existing PremiumCard in
// SettingsScreen so nothing else needs to change there.

import { useContext } from 'react';
import { type PurchasesPackage } from 'react-native-purchases';
import { PAYWALL_RESULT } from 'react-native-purchases-ui';

import { PremiumContext } from '../providers/premium-provider';

// ── Shape that PremiumCard in SettingsScreen expects ─────────────────────
// (kept identical so the card needs zero changes)
export interface UsePremiumReturn {
  isPremium:     boolean;
  isLoading:     boolean;
  isBuying:      boolean;
  isRestoring:   boolean;
  error:         string | null;

  // PremiumCard reads .localizedPrice from these
  monthlyProduct:  { localizedPrice: string } | null;
  lifetimeProduct: { localizedPrice: string } | null;

  // Actions used by PremiumCard buttons
  purchaseMonthly:  () => Promise<void>;
  purchaseLifetime: () => Promise<void>;
  restore:          () => Promise<void>;

  // Extra actions available to any screen that needs them
  purchasePackage:        (pkg: PurchasesPackage) => Promise<void>;
  presentPaywall:         () => Promise<PAYWALL_RESULT>;
  presentPaywallIfNeeded: () => Promise<PAYWALL_RESULT>;
  presentCustomerCenter:  () => Promise<void>;
  refreshCustomerInfo:    () => Promise<void>;
}

export function usePremium(): UsePremiumReturn {
  const ctx = useContext(PremiumContext);
  if (!ctx) throw new Error('usePremium must be used inside <PremiumProvider>');

  const {
    isPremium, isLoading, isBuying, isRestoring, error,
    monthlyPackage, lifetimePackage,
    purchaseMonthly, purchaseLifetime, purchasePackage,
    restore, presentPaywall, presentPaywallIfNeeded,
    presentCustomerCenter, refreshCustomerInfo,
  } = ctx;

  // Map PurchasesPackage → { localizedPrice } shape PremiumCard expects
  const monthlyProduct = monthlyPackage
    ? { localizedPrice: monthlyPackage.product.priceString }
    : null;

  const lifetimeProduct = lifetimePackage
    ? { localizedPrice: lifetimePackage.product.priceString }
    : null;

  return {
    isPremium,
    isLoading,
    isBuying,
    isRestoring,
    error,
    monthlyProduct,
    lifetimeProduct,
    purchaseMonthly,
    purchaseLifetime,
    purchasePackage,
    restore,
    presentPaywall,
    presentPaywallIfNeeded,
    presentCustomerCenter,
    refreshCustomerInfo,
  };
}