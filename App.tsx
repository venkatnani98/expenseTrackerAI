// import { enableScreens } from 'react-native-screens';
// enableScreens(false); // use JS screens, not native

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect } from 'react';
import { View } from 'react-native';  // ← replaces GestureHandlerRootView
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppErrorBoundary } from './src/components/AppErrorBoundary';
import { AppNavigator } from './src/navigation/AppNavigator';
import { ExpenseProvider } from './src/providers/expense-provider';
import { PremiumProvider } from './src/providers/premium-provider';
import mobileAds from 'react-native-google-mobile-ads';

const queryClient = new QueryClient();

export default function App() {

  useEffect(() => {
    // Initialize the Google Mobile Ads SDK immediately on startup
    mobileAds()
      .initialize()
      .catch(err => console.error('AdMob init failed:', err));
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PremiumProvider>
          <QueryClientProvider client={queryClient}>
            <ExpenseProvider>
              <AppErrorBoundary>
                <AppNavigator />
              </AppErrorBoundary>
            </ExpenseProvider>
          </QueryClientProvider>
        </PremiumProvider>
      </SafeAreaProvider>
    </View>
  );
}