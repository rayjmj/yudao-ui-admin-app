import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Redirect, Tabs } from 'expo-router';
import Colors from '@/constants/colors';
import { Theme } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { isLoggedIn, subscribeAuth } from '@/src/store/auth';
import { SidebarProvider, useSidebar } from '@/src/contexts/SidebarContext';
import Sidebar from '@/components/Sidebar';

function TabBarIcon(props: { name: React.ComponentProps<typeof FontAwesome>['name']; color: string }) {
  return <FontAwesome size={24} style={{ marginBottom: -2 }} {...props} />;
}

function HeaderMenuButton() {
  const { openSidebar } = useSidebar();
  return (
    <Pressable hitSlop={12} onPress={openSidebar}>
      <Text style={{ fontSize: 22, color: Theme.textPrimary }}>☰</Text>
    </Pressable>
  );
}

const headerStyle = {
  headerShown: true as const,
  headerStyle: { backgroundColor: Theme.bgWhite },
  headerTitleStyle: { fontSize: 17, fontWeight: '600' as const, color: Theme.textPrimary },
  headerTitleAlign: 'center' as const,
  headerShadowVisible: false,
  headerLeftContainerStyle: { paddingLeft: 16 },
  headerRightContainerStyle: { paddingRight: 16 },
};

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());

  useEffect(() => {
    const unsub = subscribeAuth(() => setLoggedIn(isLoggedIn()));
    return unsub;
  }, []);

  // 未登录 → 用 expo-router 官方 Redirect 组件跳转到登录页
  if (!loggedIn) {
    return <Redirect href="/login" />;
  }

  return (
    <SidebarProvider>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            ...headerStyle,
            tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
            headerLeft: () => <HeaderMenuButton />,
          }}
          initialRouteName="workbench"
        >
          <Tabs.Screen name="index" options={{ href: null }} />
          <Tabs.Screen
            name="workbench"
            options={{
              title: '工作台',
              tabBarIcon: ({ color }) => <TabBarIcon name="th-large" color={color} />,
              headerRight: () => null,
            }}
          />
      <Tabs.Screen
        name="cloud"
        options={{
          title: '云盘',
          tabBarIcon: ({ color }) => <TabBarIcon name="cloud" color={color} />,
          headerRight: () => null,
        }}
      />
          <Tabs.Screen
            name="contacts"
            options={{
              title: '通讯录',
              tabBarIcon: ({ color }) => <TabBarIcon name="address-book" color={color} />,
              headerRight: () => null,
            }}
          />
          <Tabs.Screen name="me" options={{ href: null }} />
        </Tabs>
        <Sidebar />
      </View>
    </SidebarProvider>
  );
}
