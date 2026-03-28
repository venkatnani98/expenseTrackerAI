// src/navigation/TabNavigator.tsx
import { useNavigation } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { THEME } from '../constants/expense';
import { AddExpenseScreen } from '../screens/AddExpenseScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { InsightsScreen } from '../screens/InsightsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useExpenseStore } from '../providers/expense-provider';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

// Small header button shown on every tab — tapping goes back to trip list
function SwitchTripButton() {
  const navigation = useNavigation<any>();
  const store = useExpenseStore();

  // store doesn't have trips yet (that lives in TripSelectorScreen for now)
  // so we gracefully fall back to 'Trip'
  const activeTripName =
    (store as any).trips?.find(
      (t: any) => t.id === (store as any).activeTripId
    )?.name ?? 'Trip';

  return (
    <Pressable
      onPress={() => navigation.navigate('TripSelector')}
      style={styles.switchBtn}
      testID="switch-trip-btn"
    >
      <Feather name="map" color={THEME.accentBlue} size={13} />
      <Text style={styles.switchText} numberOfLines={1}>{activeTripName}</Text>
      <Feather name="chevron-down" color={THEME.textMuted} size={13} />
    </Pressable>
  );
}


export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: THEME.bg },
        headerTitleStyle: { color: THEME.text, fontWeight: '700' },
        headerTintColor: THEME.text,
        // Show the trip switcher on the LEFT of every screen header
        headerLeft: () => <SwitchTripButton />,
        tabBarStyle: { backgroundColor: '#0B1625', borderTopColor: '#1A2C44' },
        tabBarActiveTintColor: THEME.accent,
        tabBarInactiveTintColor: THEME.textMuted,
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Feather name="home" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Add"
        component={AddExpenseScreen}
        options={{
          title: 'Add',
          tabBarIcon: ({ color, size }) => <Feather name="plus-circle" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => <Feather name="bar-chart-2" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Insights"
        component={InsightsScreen}
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size }) => <Feather name="star" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Feather name="settings" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 14,
    backgroundColor: '#0C1A2B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E3859',
    maxWidth: 140,
  },
  switchText: {
    color: THEME.accentBlue,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
});