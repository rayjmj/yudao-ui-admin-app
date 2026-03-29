import React, { useEffect, useState } from 'react';
import { View, Animated } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Redirect, Tabs } from 'expo-router';
import Colors from '@/constants/Colors';
import TabHeaderWithSearch from '@/components/TabHeaderWithSearch';
import MessagePlusMenu from '@/components/MessagePlusMenu';
import { useColorScheme } from '@/components/useColorScheme';
import { isLoggedIn, subscribeAuth } from '@/src/store/auth';
import { SidebarProvider, useSidebar } from '@/src/contexts/SidebarContext';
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

/** 内部布局：可访问 SidebarContext，实现 QQ 风格推动式侧滑 */
function TabLayoutInner() {
  const { t, i18n } = useTranslation();
  const colorScheme = useColorScheme();
  const { slideAnim, sidebarWidth } = useSidebar();

  const [localeKey, setLocaleKey] = useState(() => i18n.language);
  useEffect(() => {
    const handler = () => setLocaleKey(i18n.language);
    i18n.on('languageChanged', handler);
    return () => i18n.off('languageChanged', handler);
  }, [i18n]);

  // 主内容平移：slideAnim 从 -sidebarWidth → 0，主内容 0 → sidebarWidth
  const mainTranslateX = Animated.add(slideAnim, sidebarWidth);

  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View style={{ flex: 1, transform: [{ translateX: mainTranslateX }] }}>
        <Tabs
          key={localeKey}
          screenOptions={{
            ...headerStyle,
            tabBarActiveTintColor: Colors[(colorScheme ?? 'light') as keyof typeof Colors].tint,
          }}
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
      </Animated.View>
      <Sidebar />
    </View>
  );
}

export default function TabLayout() {
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());

  useEffect(() => {
    const unsub = subscribeAuth(() => setLoggedIn(isLoggedIn()));
    return unsub;
  }, []);

  useEffect(() => {
    if (!loggedIn) return;
    getRcToken().catch(() => {});
  }, [loggedIn]);

  if (!loggedIn) {
    return <Redirect href="/login" />;
  }

  return (
    <SidebarProvider>
      <SwipeMenuProvider>
        <TabLayoutInner />
      </SwipeMenuProvider>
    </SidebarProvider>
  );
}
