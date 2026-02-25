/**
 * 鸿蒙端根导航：按登录态显示登录页 | 主栈（与 app 一致）
 */
import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../contexts/AuthContext.harmony';
import { LoginScreen } from '../screens/LoginScreen.harmony';
import { MainStack } from './MainStack';

export function RootNavigator() {
  const { authReady, isLoggedIn } = useAuth();

  if (!authReady) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  if (!isLoggedIn) {
    return <LoginScreen />;
  }
  return <MainStack />;
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
});
