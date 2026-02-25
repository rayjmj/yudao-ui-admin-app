/**
 * 鸿蒙端主栈：与 app/_layout Stack 对应，包含 (tabs) 及各模块栈
 */
import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { TabNavigator } from './TabNavigator';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';

const Stack = createStackNavigator();

const PLACEHOLDER_SCREENS = [
  'attendance', 'approval', 'report', 'contact-detail', 'org-structure', 'group',
  'im', 'notify', 'meeting', 'cloud', 'announcement', 'news', 'search', 'scan',
  'login', 'agreement', 'phone-code', 'settings', 'modal',
] as const;

export function MainStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: true }}>
      <Stack.Screen name="(tabs)" component={TabNavigator} options={{ headerShown: false }} />
      {PLACEHOLDER_SCREENS.map((name) => (
        <Stack.Screen
          key={name}
          name={name}
          component={PlaceholderScreen}
          options={{ title: name }}
        />
      ))}
    </Stack.Navigator>
  );
}
