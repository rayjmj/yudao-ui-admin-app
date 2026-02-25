/**
 * Ionicons 图标抽象：iOS/Android 用 @expo/vector-icons，鸿蒙用占位保证布局 1:1。
 */
import React from 'react';
import { Platform, Text, View, StyleSheet, ViewStyle } from 'react-native';

const ICON_MAP: Record<string, string> = {
  'people-outline': '👥',
  'notifications-off-outline': '🔕',
  'chevron-forward': '›',
  'chevron-down': '▾',
  'close-circle': '✕',
  'checkmark-circle': '✓',
  'chatbubble-outline': '💬',
  'close-circle-outline': '○',
  'copy-outline': '⎘',
  'swap-horizontal-outline': '⇄',
  'person-outline': '👤',
  'person-add-outline': '➕',
  'arrow-undo-outline': '↩',
  'document-outline': '📄',
  'ellipsis-horizontal': '⋯',
  'arrow-up': '↑',
  'mic': '🎤',
  'add-circle-outline': '⊕',
  'arrow-redo-outline': '↪',
  'trash-outline': '🗑',
  'checkbox-outline': '☑',
  'text-outline': 'T',
  'chevron-back': '‹',
  'search-outline': '🔍',
  'search': '🔍',
  'add': '+',
  'close': '✕',
  'mic-outline': '🎤',
  'happy-outline': '😊',
  'ellipse-outline': '○',
  'image-outline': '🖼',
  'camera-outline': '📷',
  'folder-outline': '📁',
  'keypad-outline': '⌨',
  'grid-outline': '▦',
  'qr-code-outline': '▦',
};

type IonName = string;

export type IconIonProps = {
  name: IonName;
  size?: number;
  color?: string;
  style?: ViewStyle;
};

function IconIonExpo(props: IconIonProps) {
  const { Ionicons } = require('@expo/vector-icons');
  return <Ionicons {...props} />;
}

function IconIonHarmony({ name, size = 16, color = '#333', style }: IconIonProps) {
  const char = ICON_MAP[name] ?? '•';
  return (
    <View style={[styles.wrap, style]}>
      <Text style={[styles.text, { fontSize: Math.max(12, size * 0.9), color }]}>{char}</Text>
    </View>
  );
}

export function IconIon(props: IconIonProps) {
  if (Platform.OS === 'harmony') return <IconIonHarmony {...props} />;
  return <IconIonExpo {...props} />;
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center', alignItems: 'center' },
  text: { fontWeight: '500' },
});
