import { StyleSheet, View } from "react-native";
import {
  BannerAd,
  BannerAdSize,
  type BannerAdProps,
} from "react-native-google-mobile-ads";

import { BANNER_AD_UNIT_ID } from "../constants/admob";
import { THEME } from "../constants/expense";
import { usePremium } from "../hooks/usePremium"; // ✅ replace the broken import

interface BannerAdFooterProps {
  size?: BannerAdProps["size"];
}

export function BannerAdFooter({ size = BannerAdSize.ANCHORED_ADAPTIVE_BANNER }: BannerAdFooterProps) {
  const { isPremium } = usePremium(); // ✅

  if (isPremium) return null;

  return (
    <View style={styles.container}>
      <BannerAd
        unitId={BANNER_AD_UNIT_ID}
        size={size}
        requestOptions={{ requestNonPersonalizedAdsOnly: false }}
        onAdFailedToLoad={() => {}}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: THEME.bg,
    paddingVertical: 6,
  },
});