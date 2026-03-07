/**
 * 汇报模块 - 底部 Tab 导航（写汇报 / 我的汇报）
 */
import React from 'react';
import { Tabs } from 'expo-router';
import { Text, TouchableOpacity, Platform, StyleSheet } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme, ReportTheme } from '@/constants/theme';

const TAB_ACTIVE = ReportTheme.primary;
const TAB_INACTIVE = '#999';

function TabIcon({ name, color }: { name: string; color: string }) {
  return <IconFA name={name} size={20} color={color} />;
}

/** 统一返回按钮：纯文本箭头，与 Stack 子页面一致 */
function BackButton() {
  const router = useAppRouter();
  return (
    <TouchableOpacity
      onPress={() => router.back()}
      activeOpacity={0.5}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
    >
      <Text style={styles.backArrow}>{'‹'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
});

export default function ReportTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Theme.bgWhite },
        headerTitleStyle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        headerLeft: () => <BackButton />,
        headerLeftContainerStyle: { paddingLeft: 16 },
        tabBarActiveTintColor: TAB_ACTIVE,
        tabBarInactiveTintColor: TAB_INACTIVE,
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0.5,
          borderTopColor: ReportTheme.border,
          height: Platform.OS === 'ios' ? 84 : 60,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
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
          title: '写汇报',
          tabBarIcon: ({ color }) => <TabIcon name="pencil-square-o" color={color} />,
          headerTitle: '汇报',
        }}
      />
      <Tabs.Screen
        name="mine"
        options={{
          title: '我的汇报',
          tabBarIcon: ({ color }) => <TabIcon name="list-alt" color={color} />,
          headerTitle: '我的汇报',
        }}
      />
    </Tabs>
  );
}
