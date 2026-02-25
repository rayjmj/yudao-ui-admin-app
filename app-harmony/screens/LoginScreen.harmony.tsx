/**
 * 鸿蒙端登录占位：模拟登录后写入 AsyncStorage 并切到主栈，与 AuthContext 同 key。
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useAuth } from '../contexts/AuthContext.harmony';

export function LoginScreen() {
  const { login } = useAuth();

  const handleMockLogin = async () => {
    await login({
      accessToken: 'harmony-demo-token',
      refreshToken: 'harmony-demo-refresh',
      tenantId: null,
      userId: null,
    });
  };

  return (
    <View style={styles.centered}>
      <Text style={styles.title}>登录</Text>
      <Text style={styles.sub}>鸿蒙占位 · 对接真实登录 API 后替换</Text>
      <Pressable style={styles.button} onPress={handleMockLogin}>
        <Text style={styles.buttonText}>模拟登录</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  sub: { fontSize: 12, color: '#666', marginBottom: 24 },
  button: { backgroundColor: '#07c160', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
