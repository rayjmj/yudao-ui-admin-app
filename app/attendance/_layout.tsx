/**
 * 考勤模块 - 底部 Tab 导航（企业微信风格）
 * 3 个 Tab：打卡、申请、统计
 */
import React from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_ACTIVE = '#1E6FFF';
const TAB_INACTIVE = '#888';

function TabIcon({ name, color }: { name: string; color: string }) {
  return <IconFA name={name} size={22} color={color} />;
}

export default function AttendanceLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.min(Math.max(insets.bottom, 8), 34);
  return (
    <Tabs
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
      <Tabs.Screen
        name="index"
        options={{
          title: t('attendance.tabCheckIn'),
          tabBarIcon: ({ focused }) => <TabIcon name="map-marker" color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
      <Tabs.Screen
        name="apply"
        options={{
          title: t('attendance.tabApply'),
          tabBarIcon: ({ focused }) => <TabIcon name="plus-square-o" color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t('attendance.tabStats'),
          tabBarIcon: ({ focused }) => <TabIcon name="bar-chart" color={focused ? TAB_ACTIVE : TAB_INACTIVE} />,
        }}
      />
      <Tabs.Screen name="apply-records" options={{ href: null }} />
      <Tabs.Screen name="machine" options={{ href: null }} />
      <Tabs.Screen name="manage" options={{ href: null }} />
    </Tabs>
  );
}
