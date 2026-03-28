import { Platform } from 'react-native';

// Must match exactly what you created in Play Console / App Store Connect
export const PREMIUM_MONTHLY_SKU = 'premium_monthly';
export const PREMIUM_LIFETIME_SKU = 'premium_lifetime';

export const SUBSCRIPTION_SKUS = Platform.select({
  android: [PREMIUM_MONTHLY_SKU],
  ios: [PREMIUM_MONTHLY_SKU],
}) as string[];

export const ONE_TIME_SKUS = Platform.select({
  android: [PREMIUM_LIFETIME_SKU],
  ios: [PREMIUM_LIFETIME_SKU],
}) as string[];

export const ALL_SKUS = [...SUBSCRIPTION_SKUS, ...ONE_TIME_SKUS];

// Legacy — kept for compatibility with existing usePremium references
export const PREMIUM_SKU = PREMIUM_LIFETIME_SKU;
export const IAP_SKUS = ALL_SKUS;