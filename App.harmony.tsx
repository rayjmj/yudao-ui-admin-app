/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 当前为占位页；后续阶段可逐屏替换为复用 app/** 或鸿蒙专用实现。
 */
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider, useAuth } from './app-harmony/contexts/AuthContext.harmony';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';
import { SwipeMenuProvider } from './src/contexts/SwipeMenuContext';
import { SidebarProvider } from './src/contexts/SidebarContext';
import Sidebar from './components/Sidebar';
import { requestInitPermissions } from './src/utils/initPermissions';

const linking = {
  prefixes: ['yudaouiadminapp://'],
  config: {
    screens: {
      Main: {
        screens: {
          '(tabs)': {
            screens: {
              index: '',
              bi: 'bi',
              message: 'message',
              workbench: 'workbench',
              contacts: 'contacts',
              me: 'me',
            },
          },
          approval: 'approval',
          'bi-callback': 'bi-callback',
          login: 'login',
        },
      },
    },
  },
};

function AppInner() {
  const { authReady } = useAuth();
  const permRequested = useRef(false);

  useEffect(() => {
    if (!authReady || permRequested.current) return;
    permRequested.current = true;
    requestInitPermissions();
  }, [authReady]);

  return (
    <NavigationContainer linking={linking}>
      <SidebarProvider>
        <SwipeMenuProvider>
          <View style={{ flex: 1 }}>
            <RootNavigator />
            <Sidebar />
          </View>
        </SwipeMenuProvider>
      </SidebarProvider>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppInner />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
