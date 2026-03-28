/**
 * AdMob configuration
 * App ID: ca-app-pub-7032136716599234~9019119473
 */

// import { Platform } from "react-native";

// // ─── Real Ad Unit IDs ────────────────────────────────────────────────────────
// const REAL_BANNER_ID      = "ca-app-pub-7032136716599234/7082716690";
// const REAL_INTERSTITIAL_ID = "ca-app-pub-7032136716599234/3143471685";

// // ─── Google Test Ad Unit IDs (use during development) ────────────────────────
// const TEST_BANNER_ANDROID      = "ca-app-pub-3940256099942544/6300978111";
// const TEST_BANNER_IOS          = "ca-app-pub-3940256099942544/2934735716";
// const TEST_INTERSTITIAL_ANDROID = "ca-app-pub-3940256099942544/1033173712";
// const TEST_INTERSTITIAL_IOS    = "ca-app-pub-3940256099942544/4411468910";

// const IS_PRODUCTION = process.env.NODE_ENV === "production";

// export const ADMOB_APP_ID = "ca-app-pub-7032136716599234~9019119473";

// export const BANNER_AD_UNIT_ID = IS_PRODUCTION
//   ? REAL_BANNER_ID
//   : Platform.OS === "ios"
//   ? TEST_BANNER_IOS
//   : TEST_BANNER_ANDROID;

// export const INTERSTITIAL_AD_UNIT_ID = IS_PRODUCTION
//   ? REAL_INTERSTITIAL_ID
//   : Platform.OS === "ios"
//   ? TEST_INTERSTITIAL_IOS
//   : TEST_INTERSTITIAL_ANDROID;



import { Platform } from 'react-native';

// Test IDs during development — replace with real IDs before publishing
export const INTERSTITIAL_AD_UNIT_ID = Platform.select({
  android: 'ca-app-pub-7032136716599234/3143471685', 
  ios: 'ca-app-pub-3940256099942544/4411468910', // Google test interstitial for iOS (real ID used on Android since test ID shows warning)
}) as string;

export const BANNER_AD_UNIT_ID = Platform.select({
  android: 'ca-app-pub-7032136716599234/7082716690',
  ios: 'ca-app-pub-3940256099942544/2934735716', // Google test banner for iOS (real ID used on Android since test ID shows warning)
}) as string;