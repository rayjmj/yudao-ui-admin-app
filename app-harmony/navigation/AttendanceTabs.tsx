/**
 * 考勤模块 - 底部 Tab 导航（企业微信风格）
 * 对应 Expo 端 app/attendance/_layout.tsx，3 个 Tab：打卡、申请、统计
 */
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '../../src/platform/IconFA';
import CheckInScreen from '../../app/attendance/index';
import ApplyScreen from '../../app/attendance/apply';
import StatsScreen from '../../app/attendance/stats';

const Tab = createBottomTabNavigator();

const TAB_ACTIVE = '#1E6FFF';
const TAB_INACTIVE = '#888';

export default function AttendanceTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.min(Math.max(insets.bottom, 8), 34);
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: TAB_ACTIVE,
        tabBarInactiveTintColor: TAB_INACTIVE,
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0.5,
          borderTopColor: '#e8e8e8',
          height: 52 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '500',
        },
      }}
    >
      <Tab.Screen
        name="checkin"
        component={CheckInScreen}
        options={{
          title: '打卡',
          tabBarIcon: ({ focused }) => <IconFA name="map-marker" size={22} color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
      <Tab.Screen
        name="apply"
        component={ApplyScreen}
        options={{
          title: '申请',
          tabBarIcon: ({ focused }) => <IconFA name="plus-square-o" size={22} color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
      <Tab.Screen
        name="stats"
        component={StatsScreen}
        options={{
          title: '统计',
          tabBarIcon: ({ focused }) => <IconFA name="bar-chart" size={22} color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
    </Tab.Navigator>
  );
}
