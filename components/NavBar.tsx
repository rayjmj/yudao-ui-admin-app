import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Theme } from '@/constants/theme';

type NavBarProps = {
  title: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
};

export function NavBar({ title, left, right }: NavBarProps) {
  return (
    <View style={styles.navBar}>
      <View style={styles.navLeft}>{left ?? null}</View>
      <Text style={styles.navTitle}>{title}</Text>
      <View style={styles.navRight}>{right ?? null}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: 16,
    backgroundColor: Theme.bgWhite,
  },
  navLeft: { minWidth: 40 },
  navTitle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  navRight: { minWidth: 40, alignItems: 'flex-end' },
});
