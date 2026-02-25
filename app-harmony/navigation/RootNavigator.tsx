/**
 * 鸿蒙端根导航：登录 | 主栈（与 app 一致：先 Tab，再各模块栈）
 */
import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { MainStack } from './MainStack';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';

const Stack = createStackNavigator();

export function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Main">
      <Stack.Screen name="Login" component={PlaceholderScreen} initialParams={{ name: 'login' }} />
      <Stack.Screen name="Main" component={MainStack} />
    </Stack.Navigator>
  );
}
