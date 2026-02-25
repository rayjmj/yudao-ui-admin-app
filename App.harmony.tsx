/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 当前为占位页；后续阶段可逐屏替换为复用 app/** 或鸿蒙专用实现。
 */
import React from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider } from './app-harmony/contexts/AuthContext.harmony';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';
import { SwipeMenuProvider } from './src/contexts/SwipeMenuContext';
import { SidebarProvider } from './src/contexts/SidebarContext';
import Sidebar from './components/Sidebar';

const linking = {
  prefixes: ['yudaouiadminapp://'],
  config: {
    screens: {
      Main: {
        screens: {
          '(tabs)': {
            screens: {
              index: '',
              message: 'message',
              workbench: 'workbench',
              contacts: 'contacts',
              me: 'me',
            },
          },
          approval: 'approval',
          login: 'login',
        },
      },
    },
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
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
      </AuthProvider>
    </SafeAreaProvider>
  );
}
