/**
 * FontAwesome 图标抽象：iOS/Android 用 @expo/vector-icons，鸿蒙用占位（emoji/SVG）保证布局 1:1。
 */
import React from 'react';
import { Platform, Text, View, StyleSheet, ViewStyle, TextStyle } from 'react-native';

const ICON_MAP: Record<string, string> = {
  'comments-o': '💬',
  'square-o': '☐',
  'at': '@',
  'user-o': '👤',
  'users': '👥',
  'angle-down': '▾',
  'bell-o': '🔔',
  'bullhorn': '📢',
  'newspaper-o': '📰',
  'sitemap': '🗂',
  'map-marker': '📍',
  'check-square-o': '☑',
  'list-alt': '📋',
  'building-o': '🏢',
  'cloud': '☁',
  'plus-square-o': '➕',
  'send-o': '➤',
  'calendar-o': '📅',
  'plane': '✈',
  'clock-o': '🕐',
  'pencil-square-o': '✏',
  'times-circle': '✕',
  'camera': '📷',
  'check': '✓',
  'comment-o': '💬',
  'phone': '📞',
  'envelope-o': '✉',
  'briefcase': '💼',
  'sort-numeric-asc': '#',
  'angle-right': '›',
  'file-text-o': '📄',
  'bar-chart-o': '📊',
  'bar-chart': '📊',
  'money': '¥',
  'check-circle': '✓',
  'arrow-circle-up': '↑',
  'arrow-circle-down': '↓',
  'cog': '⚙',
};

type FaName = keyof typeof ICON_MAP | string;

export type IconFAProps = {
  name: FaName;
  size?: number;
  color?: string;
  style?: ViewStyle | TextStyle;
};

function IconFAExpo(props: IconFAProps) {
  const FontAwesome = require('@expo/vector-icons/FontAwesome').default;
  return <FontAwesome {...props} />;
}

function IconFAHarmony({ name, size = 16, color = '#333', style }: IconFAProps) {
  const char = ICON_MAP[name as string] ?? '•';
  return (
    <View style={[styles.wrap, style as ViewStyle]}>
      <Text style={[styles.text, { fontSize: Math.max(12, size * 0.9), color }]}>{char}</Text>
    </View>
  );
}

export function IconFA(props: IconFAProps) {
  if (Platform.OS === 'harmony') return <IconFAHarmony {...props} />;
  return <IconFAExpo {...props} />;
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center', alignItems: 'center' },
  text: { fontWeight: '500' },
});
