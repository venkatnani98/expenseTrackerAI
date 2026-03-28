import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { THEME } from '../constants/expense';

export function ModalScreen() {
  const navigation = useNavigation();

  return (
    <Modal animationType="fade" transparent visible onRequestClose={() => navigation.goBack()}>
      <Pressable style={styles.overlay} onPress={() => navigation.goBack()} testID="modal-overlay">
        <Pressable style={styles.card} testID="modal-card">
          <Pressable style={styles.close} onPress={() => navigation.goBack()} testID="modal-close-button">
            <Feather name="x" color={THEME.textMuted} size={18} />
          </Pressable>
          <Text style={styles.title}>Trip tip</Text>
          <Text style={styles.body}>
            Add location to each expense so AI suggestions become more accurate for cheaper food and activities nearby.
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 8, 17, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: '#244160',
    padding: 18,
    gap: 10,
  },
  close: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardSoft,
  },
  title: { color: THEME.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  body: { color: THEME.textMuted, lineHeight: 20, paddingRight: 20 },
});