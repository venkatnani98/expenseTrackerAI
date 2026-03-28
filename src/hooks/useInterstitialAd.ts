import { useCallback, useEffect, useRef } from 'react';
import {
  AdEventType,
  InterstitialAd,
  type AdEventListener,
} from 'react-native-google-mobile-ads';

import { INTERSTITIAL_AD_UNIT_ID } from '../constants/admob';
import { usePremium } from '../hooks/usePremium';;

export function useInterstitialAd() {
  const { isPremium } = usePremium();
  const interstitialRef = useRef<InterstitialAd | null>(null);
  const isLoadedRef = useRef(false);

  const loadAd = useCallback(() => {
    if (isPremium) return;

    const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID, {
      requestNonPersonalizedAdsOnly: false,
    });

    const onLoaded: AdEventListener = () => {
      isLoadedRef.current = true;
    };

    const onClosed: AdEventListener = () => {
      isLoadedRef.current = false;
      loadAd(); // preload next
    };

    const onError: AdEventListener = () => {
      isLoadedRef.current = false;
      setTimeout(loadAd, 30_000); // retry after 30s
    };

    ad.addAdEventListener(AdEventType.LOADED, onLoaded);
    ad.addAdEventListener(AdEventType.CLOSED, onClosed);
    ad.addAdEventListener(AdEventType.ERROR, onError);

    ad.load();
    interstitialRef.current = ad;
  }, [isPremium]);

  useEffect(() => {
    loadAd();
  }, [loadAd]);

  const showAd = useCallback(() => {
    if (isPremium) return;
    if (interstitialRef.current && isLoadedRef.current) {
      interstitialRef.current.show();
    }
  }, [isPremium]);

  return { showAd };
}