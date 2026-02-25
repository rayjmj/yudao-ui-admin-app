/**
 * 鸿蒙端 Tab 导航：与 app/(tabs) 对应 — index, message, workbench, contacts, me
 * 消息/工作台/通讯录/我的 使用 app/ 下同一页面组件（平台抽象层保证 1:1 行为）。
 */
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
// 1:1 复用 app/ 页面（通过 src/platform 抽象层在鸿蒙下用 navigation/图标替代）
import MessageScreen from '../../app/(tabs)/message';
import WorkbenchScreen from '../../app/(tabs)/workbench';
import ContactsScreen from '../../app/(tabs)/contacts';
import MeScreen from '../../app/(tabs)/me';
import IndexRedirectScreen from '../screens/IndexRedirectScreen';

const Tab = createBottomTabNavigator();

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: true }}
      initialRouteName="message"
    >
      <Tab.Screen name="index" component={IndexRedirectScreen} options={{ title: '首页', tabBarButton: () => null }} />
      <Tab.Screen name="message" component={MessageScreen} options={{ title: '消息' }} />
      <Tab.Screen name="workbench" component={WorkbenchScreen} options={{ title: '工作台' }} />
      <Tab.Screen name="contacts" component={ContactsScreen} options={{ title: '通讯录' }} />
      <Tab.Screen name="me" component={MeScreen} options={{ title: '我的', tabBarButton: () => null }} />
    </Tab.Navigator>
  );
}
