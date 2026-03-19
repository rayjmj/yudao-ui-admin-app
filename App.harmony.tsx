/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 预加载 FontAwesome、Ionicons 字体，使鸿蒙端图标与 iOS/Android 一致。
 */
import React, { useEffect, useRef } from 'react';
import { initI18n, getSavedLocale } from './src/i18n';
import i18n from 'i18next';
import { View } from 'react-native';

initI18n();

import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef, type LinkingOptions } from '@react-navigation/native';
import { AuthProvider, useAuth } from './app-harmony/contexts/AuthContext.harmony';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';
import { SwipeMenuProvider } from './src/contexts/SwipeMenuContext';
import { SidebarProvider } from './src/contexts/SidebarContext';
import { CloudUploadProvider } from './src/contexts/CloudUploadContext';
import Sidebar from './components/Sidebar';
import { requestInitPermissions } from './src/utils/initPermissions';
import { addNotificationResponseListener, checkPendingNotificationExtrasOnReady } from './src/utils/notificationSetup.harmony';
import { setHarmonyNavigationRef } from './src/platform/harmonyNavigationRef';
import { setTabJustSwitched } from './src/utils/tabSwitchGuard';
import { MeetingProvider } from './src/contexts/MeetingContext';
import { IncomingCallProvider } from './src/contexts/IncomingCallContext';
import { MeetingFloatingOverlay } from './src/components/MeetingFloatingOverlay';
import { MeetingConflictOverlay } from './src/components/MeetingConflictOverlay';
import { HarmonyCallRejectListener } from './src/components/HarmonyCallRejectListener';
import { SessionKickedListener } from './src/components/SessionKickedListener';
import { localDb } from './src/services/localDb';
import { warmupMemoryCache } from './src/services/im/syncService';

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

function AppInner() {
  const { authReady } = useAuth();
  const permRequested = useRef(false);

  useEffect(() => {
    localDb.initDb()
      .then(() => warmupMemoryCache(30))
      .catch(() => {});
    getSavedLocale().then((lng) => {
      if (lng) i18n.changeLanguage(lng);
    });
  }, []);

  useEffect(() => {
    if (!authReady || permRequested.current) return;
    permRequested.current = true;
    requestInitPermissions();
  }, [authReady]);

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
                <View style={{ flex: 1 }}>
                  <RootNavigator />
                  <Sidebar />
                </View>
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
