import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Redirect, Tabs } from 'expo-router';
import Colors from '@/constants/Colors';
import TabHeaderWithSearch from '@/components/TabHeaderWithSearch';
import MessagePlusMenu from '@/components/MessagePlusMenu';
import { useColorScheme } from '@/components/useColorScheme';
import { isLoggedIn, subscribeAuth } from '@/src/store/auth';
import { SidebarProvider } from '@/src/contexts/SidebarContext';
import { SwipeMenuProvider } from '@/src/contexts/SwipeMenuContext';
import Sidebar from '@/components/Sidebar';
import { getRcToken } from '@/src/services/im/rocketChat';
import { hasDataEaseAccess } from '@/src/services/dataease';

function TabBarIcon(props: { name: string; color: string }) {
  return <IconFA name={props.name} size={24} color={props.color} style={{ marginBottom: -2 }} />;
}

const headerStyle = {
  headerShown: true as const,
  headerStyle: { backgroundColor: 'transparent' },
  headerShadowVisible: false,
  header: ({ options }: { options: Record<string, unknown> }) => <TabHeaderWithSearch title={(options.title as string) ?? ''} headerRight={(typeof options.headerRight === 'function' ? options.headerRight() : undefined) as React.ReactNode} />,
};

export default function TabLayout() {
  const { t, i18n } = useTranslation();
  const colorScheme = useColorScheme();
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());
  /** 显式订阅语言切换，鸿蒙端有时 useTranslation 不触发 Tab 重渲染，用此 state 强制 Tabs remount */
  const [localeKey, setLocaleKey] = useState(() => i18n.language);
  useEffect(() => {
    const handler = () => setLocaleKey(i18n.language);
    i18n.on('languageChanged', handler);
    return () => i18n.off('languageChanged', handler);
  }, [i18n]);

  useEffect(() => {
    const unsub = subscribeAuth(() => setLoggedIn(isLoggedIn()));
    return unsub;
  }, []);

  // 主流 IM 方案：登录成功后预取 RC Token，进入消息/聊天时立即可用，减少白屏和「记录没了再刷才有」问题
  useEffect(() => {
    if (!loggedIn) return;
    getRcToken().catch(() => {});
  }, [loggedIn]);

  // 未登录 → 用 expo-router 官方 Redirect 组件跳转到登录页
  if (!loggedIn) {
    return <Redirect href="/login" />;
  }

  return (
    <SidebarProvider>
      <SwipeMenuProvider>
        <View style={{ flex: 1 }}>
          <Tabs
            key={localeKey}
            screenOptions={{
              ...headerStyle,
              tabBarActiveTintColor: Colors[(colorScheme ?? 'light') as keyof typeof Colors].tint,
            }}
            // 默认先进入 index，由 index 基于后端 DataEase 报表入口异步重定向到 BI 或消息
            initialRouteName="index"
          >
          <Tabs.Screen name="index" options={{ href: null }} />
          <Tabs.Screen
            name="bi"
            options={{
              title: t('tabs.bi'),
              tabBarIcon: ({ color }: { color: string }) => <TabBarIcon name="bar-chart" color={color} />,
            }}
          />
          <Tabs.Screen
            name="message"
            options={{
              title: t('tabs.message'),
              tabBarIcon: ({ color }: { color: string }) => <TabBarIcon name="comments-o" color={color} />,
              headerRight: () => <MessagePlusMenu />,
              tabBarBadgeStyle: { fontSize: 10, minWidth: 16, height: 16, lineHeight: 14, borderRadius: 8, paddingHorizontal: 2 },
            }}
          />
          <Tabs.Screen
            name="workbench"
            options={{
              title: t('tabs.workbench'),
              tabBarIcon: ({ color }: { color: string }) => (
                <IconIon name="grid-outline" size={24} color={color} style={{ marginBottom: -2 }} />
              ),
            }}
          />
          <Tabs.Screen
            name="contacts"
            options={{
              title: t('tabs.contacts'),
              tabBarIcon: ({ color }: { color: string }) => <TabBarIcon name="user-o" color={color} />,
            }}
          />
          <Tabs.Screen name="me" options={{ href: null }} />
        </Tabs>
        <Sidebar />
        </View>
      </SwipeMenuProvider>
    </SidebarProvider>
  );
}
