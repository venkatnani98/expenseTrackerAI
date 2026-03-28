// src/navigation/AppNavigator.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { THEME } from '../constants/expense';
import { ModalScreen } from '../screens/ModalScreen';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { TripSelectorScreen } from '../screens/TripSelectorScreen';
import type { RootStackParamList } from './types';
import { TabNavigator } from './TabNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="TripSelector"
        screenOptions={{
          headerStyle: { backgroundColor: THEME.bg },
          headerTitleStyle: { color: THEME.text, fontWeight: '700' },
          headerTintColor: THEME.text,
          headerBackTitle: 'Back',
        }}
      >
        <Stack.Screen
          name="TripSelector"
          options={{ headerShown: false }}
        >
          {({ navigation }) => (
            <TripSelectorScreen
              onSelectTrip={() => {
                // Trip state lives inside TripSelectorScreen for now.
                // navigate.replace so the back button won't return here.
                navigation.replace('Tabs');
              }}
            />
          )}
        </Stack.Screen>

        {/* ── Existing screens unchanged ── */}
        <Stack.Screen
          name="Tabs"
          component={TabNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Modal"
          component={ModalScreen}
          options={{ presentation: 'transparentModal', headerShown: false }}
        />
        <Stack.Screen
          name="NotFound"
          component={NotFoundScreen}
          options={{ title: 'Page not found' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}