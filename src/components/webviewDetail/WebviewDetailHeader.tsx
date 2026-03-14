import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { webviewDetailStyles as styles } from '@/src/features/webviewDetail/webviewDetailStyles';

export function WebviewDetailHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable style={styles.headerBack} onPress={onBack} hitSlop={12}>
        <Text style={styles.headerBackIcon}>{'‹'}</Text>
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight} />
    </View>
  );
}
