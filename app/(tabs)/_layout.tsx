import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import Colors from '@/constants/colors';
import TabHeaderWithSearch from '@/components/TabHeaderWithSearch';
import MessagePlusMenu from '@/components/MessagePlusMenu';
import { useColorScheme } from '@/components/useColorScheme';
import { isLoggedIn, subscribeAuth } from '@/src/store/auth';
import { SidebarProvider } from '@/src/contexts/SidebarContext';
import { SwipeMenuProvider } from '@/src/contexts/SwipeMenuContext';
import Sidebar from '@/components/Sidebar';
import { getRcToken } from '@/src/services/im/rocketChat';

function TabBarIcon(props: { name: React.ComponentProps<typeof FontAwesome>['name']; color: string }) {
  return <FontAwesome size={24} style={{ marginBottom: -2 }} {...props} />;
}

const headerStyle = {
  headerShown: true as const,
  headerStyle: { backgroundColor: 'transparent' },
  headerShadowVisible: false,
  header: ({ options }: { options: { title?: string; headerRight?: () => React.ReactNode } }) => (
    <TabHeaderWithSearch title={options.title ?? ''} headerRight={options.headerRight?.()} />
  ),
};

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());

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
          screenOptions={{
            ...headerStyle,
            tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
          }}
          initialRouteName="message"
        >
          <Tabs.Screen name="index" options={{ href: null }} />
          <Tabs.Screen
            name="message"
            options={{
              title: '消息',
              tabBarIcon: ({ color }) => <TabBarIcon name="comments-o" color={color} />,
              headerRight: () => <MessagePlusMenu />,
            }}
          />
          <Tabs.Screen
            name="workbench"
            options={{
              title: '工作台',
              tabBarIcon: ({ color }) => (
                <Ionicons name="grid-outline" size={24} color={color} style={{ marginBottom: -2 }} />
              ),
            }}
          />
          <Tabs.Screen
            name="contacts"
            options={{
              title: '通讯录',
              tabBarIcon: ({ color }) => <TabBarIcon name="user-o" color={color} />,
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
