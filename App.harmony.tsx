/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 预加载 FontAwesome、Ionicons 字体，使鸿蒙端图标与 iOS/Android 一致。
 */
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { AuthProvider, useAuth } from './app-harmony/contexts/AuthContext.harmony';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';
import { SwipeMenuProvider } from './src/contexts/SwipeMenuContext';
import { SidebarProvider } from './src/contexts/SidebarContext';
import { CloudUploadProvider } from './src/contexts/CloudUploadContext';
import Sidebar from './components/Sidebar';
import { requestInitPermissions } from './src/utils/initPermissions';

const linking: LinkingOptions<any> = {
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
      <CloudUploadProvider>
        <SidebarProvider>
          <SwipeMenuProvider>
            <View style={{ flex: 1 }}>
              <RootNavigator />
              <Sidebar />
            </View>
          </SwipeMenuProvider>
        </SidebarProvider>
      </CloudUploadProvider>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    ...require('@expo/vector-icons/FontAwesome').default.font,
    ...require('@expo/vector-icons/Ionicons').default.font,
  });

  if (fontError) {
    console.warn('[Harmony] Icon font load error:', fontError);
  }

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
          <AppInner />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
