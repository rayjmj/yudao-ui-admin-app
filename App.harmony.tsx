/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 预加载 FontAwesome、Ionicons 字体，使鸿蒙端图标与 iOS/Android 一致。
 */
import React, { useEffect } from 'react';
import { initI18n, getSavedLocale } from './src/i18n';
import i18n from 'i18next';
import { View, Animated } from 'react-native';

initI18n();

import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef, type LinkingOptions } from '@react-navigation/native';
import { AuthProvider, useAuth } from './app-harmony/contexts/AuthContext.harmony';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';
import { SwipeMenuProvider } from './src/contexts/SwipeMenuContext';
import { SidebarProvider, useSidebar } from './src/contexts/SidebarContext';
import { CloudUploadProvider } from './src/contexts/CloudUploadContext';
import Sidebar from './components/Sidebar';
import { requestInitPermissions, resetPermissionInitFlag } from './src/utils/initPermissions';
import {
  addNotificationResponseListener,
  checkPendingNotificationExtrasOnReady,
  registerForPushNotificationsAsync,
} from './src/utils/notificationSetup.harmony';
import { setHarmonyNavigationRef } from './src/platform/harmonyNavigationRef';
import { setTabJustSwitched } from './src/utils/tabSwitchGuard';
import { MeetingProvider } from './src/contexts/MeetingContext';
import { IncomingCallProvider } from './src/contexts/IncomingCallContext';
import { MeetingFloatingOverlay } from './src/components/MeetingFloatingOverlay';
import { MeetingConflictOverlay } from './src/components/MeetingConflictOverlay';
import { HarmonyCallRejectListener } from './src/components/HarmonyCallRejectListener';
import { SessionKickedListener } from './src/components/SessionKickedListener';
import { localDb } from './src/services/localDb';
import { warmupMemoryCache, registerReconnectListener } from './src/services/im/syncService';

const navigationRef = createNavigationContainerRef();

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

/** QQ 风格推动式侧栏容器 */
function SidebarPushLayout({ children }: { children: React.ReactNode }) {
  const { slideAnim, sidebarWidth } = useSidebar();
  const mainTranslateX = Animated.add(slideAnim, sidebarWidth);
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View style={{ flex: 1, transform: [{ translateX: mainTranslateX }] }}>
        {children}
      </Animated.View>
      <Sidebar />
    </View>
  );
}

function AppInner() {
  const { authReady, isLoggedIn } = useAuth();

  useEffect(() => {
    localDb.initDb()
      .then(() => warmupMemoryCache(30))
      .catch(() => {});
    getSavedLocale().then((lng) => {
      if (lng) i18n.changeLanguage(lng);
    });
    registerReconnectListener();
  }, []);

  // 登录后请求权限（内部有持久化判断，已完成过不再弹窗）
  useEffect(() => {
    if (!authReady) return;
    if (isLoggedIn) {
      const timer = setTimeout(() => requestInitPermissions(), 1500);
      return () => clearTimeout(timer);
    } else {
      // 登出时重置标记，下次登录重新走授权流程
      resetPermissionInitFlag();
    }
  }, [authReady, isLoggedIn]);

  useEffect(() => {
    if (!authReady || !isLoggedIn) return;
    // 鸿蒙端：登录后初始化 JPush，注册设备 Token
    registerForPushNotificationsAsync().catch(() => {});
  }, [authReady, isLoggedIn]);

  useEffect(() => {
    setHarmonyNavigationRef(navigationRef as never);
    const remove = addNotificationResponseListener();
    return () => {
      setHarmonyNavigationRef(null);
      remove();
    };
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      onReady={checkPendingNotificationExtrasOnReady}
      onStateChange={() => setTabJustSwitched()}
    >
      <MeetingProvider>
        <View style={{ flex: 1, position: 'relative' }}>
          <HarmonyCallRejectListener />
          <SessionKickedListener />
          <IncomingCallProvider>
          <CloudUploadProvider>
            <SidebarProvider>
              <SwipeMenuProvider>
                <SidebarPushLayout>
                  <RootNavigator />
                </SidebarPushLayout>
              </SwipeMenuProvider>
            </SidebarProvider>
          </CloudUploadProvider>
          </IncomingCallProvider>
          <MeetingFloatingOverlay />
          <MeetingConflictOverlay />
        </View>
      </MeetingProvider>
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
