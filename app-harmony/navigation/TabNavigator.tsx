/**
 * 鸿蒙端 Tab 导航：与 app/(tabs) 对应 — index, message, workbench, contacts, me
 */
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';

const Tab = createBottomTabNavigator();

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: true }}
      initialRouteName="message"
    >
      <Tab.Screen name="index" component={PlaceholderScreen} options={{ title: '首页', tabBarButton: () => null }} />
      <Tab.Screen name="message" component={PlaceholderScreen} options={{ title: '消息' }} />
      <Tab.Screen name="workbench" component={PlaceholderScreen} options={{ title: '工作台' }} />
      <Tab.Screen name="contacts" component={PlaceholderScreen} options={{ title: '通讯录' }} />
      <Tab.Screen name="me" component={PlaceholderScreen} options={{ title: '我的', tabBarButton: () => null }} />
    </Tab.Navigator>
  );
}
