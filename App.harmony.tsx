/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，无 Expo。
 * 首屏占位，后续阶段可接入与 app/ 等价的导航与页面。
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

const Stack = createStackNavigator();

function HomeScreen() {
  return (
    <View style={styles.centered}>
      <Text style={styles.title}>Hello Harmony</Text>
      <Text style={styles.sub}>yudao-ui-admin-app · RNOH 入口已跑通</Text>
    </View>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerTitle: '芋道 App' }}>
        <Stack.Screen name="Home" component={HomeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 8,
  },
  sub: {
    fontSize: 14,
    color: '#666',
  },
});
