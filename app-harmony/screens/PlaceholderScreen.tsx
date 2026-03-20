/**
 * 鸿蒙端占位页：与 app/ 路由对应，后续可替换为实际页面组件。
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

type Props = { route: { name: string; params?: Record<string, unknown> } };

export function PlaceholderScreen({ route }: Props) {
  const name = String(route.params?.name ?? route.name);
  return (
    <View style={styles.centered}>
      <Text style={styles.title}>{name}</Text>
      <Text style={styles.sub}>鸿蒙占位 · 待接入业务</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  title: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  sub: { fontSize: 12, color: '#666' },
});
