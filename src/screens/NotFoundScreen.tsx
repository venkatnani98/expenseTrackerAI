import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { THEME } from '../constants/expense';

export function NotFoundScreen() {
  const navigation = useNavigation();

  return (
    <View style={styles.container} testID="not-found-screen">
      <View style={styles.iconWrap}>
        <Feather name="compass" color={THEME.accent} size={26} />
      </View>
      <Text style={styles.title}>Route not found</Text>
      <Text style={styles.subtitle}>This travel budget page does not exist.</Text>
      <Pressable onPress={() => navigation.navigate('Tabs' as never)} testID="not-found-home-link">
        <Text style={styles.link}>Go to dashboard</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: THEME.bg,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: '#244160',
  },
  title: { color: THEME.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: THEME.textMuted },
  link: { marginTop: 8, color: THEME.accentBlue, fontWeight: '700' },
});