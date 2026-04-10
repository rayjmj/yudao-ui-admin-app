import '@/src/suppressKeepAwakeError';

import { LogBox, Platform, View } from 'react-native';
import * as Sentry from '@sentry/react-native';
import { initI18n, getSavedLocale } from '@/src/i18n';
import i18n from 'i18next';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { PaperProvider } from 'react-native-paper';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/src/services/queryClient';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { clearRcTokenCache } from '@/src/services/im/rocketChat';
import { clearImCache } from '@/src/services/im/imCache';
import { localDb } from '@/src/services/localDb';
import { warmupMemoryCache, registerReconnectListener } from '@/src/services/im/syncService';
import { setupCallKit } from '@/src/services/callKit';
import { initAuthFromStorage, isLoggedIn, subscribeAuth, earlyAuthPromise } from '@/src/store/auth';
import { clearUserProfile, initUserProfileFromStorage } from '@/src/store/userProfile';
import {
  addAliyunNotificationOpenListener,
  addNotificationResponseListener,
} from '@/src/utils/notificationSetup';
import { requestInitPermissions, triggerNetworkPermissionPrompt, resetPermissionInitFlag } from '@/src/utils/initPermissions';
import { CloudUploadProvider } from '@/src/contexts/CloudUploadContext';
import { MeetingProvider } from '@/src/contexts/MeetingContext';
import { IncomingCallProvider } from '@/src/contexts/IncomingCallContext';
import { MeetingFloatingOverlay } from '@/src/components/MeetingFloatingOverlay';
import { MeetingConflictOverlay } from '@/src/components/MeetingConflictOverlay';
import { SessionKickedListener } from '@/src/components/SessionKickedListener';
import { startSessionMonitor, stopSessionMonitor } from '@/src/utils/sessionMonitor';
import { HarmonyCallRejectListener } from '@/src/components/HarmonyCallRejectListener';
import { ErrorBoundary as AppErrorBoundary } from '@/src/components/ErrorBoundary';
import { logger } from '@/src/utils/logger';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Initialize Sentry for crash reporting (no-op if DSN not configured)
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';
if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    enableAutoSessionTracking: true,
    tracesSampleRate: 0.2,
    enabled: !__DEV__,
  });
}

// Hermes 缺少 Web API，须在 LiveKit 加载前补齐，否则内部引用 WebSocket.CLOSING 等会崩溃
if (typeof globalThis.Event === 'undefined') {
  (globalThis as any).Event = class Event {
    type: string;
    constructor(type: string) { this.type = type; }
  };
}
if (typeof WebSocket !== 'undefined') {
  const WS = WebSocket as any;
  if (WS.CONNECTING === undefined) WS.CONNECTING = 0;
  if (WS.OPEN === undefined) WS.OPEN = 1;
  if (WS.CLOSING === undefined) WS.CLOSING = 2;
  if (WS.CLOSED === undefined) WS.CLOSED = 3;
}
// Hermes 无 DOMException，livekit-client / WebRTC 链路在加载时会引用
if (typeof (globalThis as any).DOMException === 'undefined') {
  (globalThis as any).DOMException = class DOMException extends Error {
    readonly code: number;
    constructor(message: string = '', name: string = 'Error') {
      super(typeof message === 'string' ? message : String(message));
      this.name = name;
      this.code = 0;
    }
  };
}

// LiveKit RN 需在首屏加载时注册 WebRTC 全局（仅 iOS/Android，鸿蒙使用 WebView H5 方案）
if ((Platform.OS as string) !== 'harmony') {
  try {
    const { registerGlobals } = require('@livekit/react-native');
    if (typeof registerGlobals === 'function') registerGlobals();
  } catch {
    // 未安装 @livekit/react-native 或开发环境未 link 时忽略
  }
}

initI18n();

initI18n();

// 过滤 LiveKit 在未拿到视频尺寸时的噪音日志（不影响实际功能）
// 过滤 "Closing of undefined"：livekit-client 在 RN/Hermes 下 EngineEvent 可能未就绪，通话功能正常
LogBox.ignoreLogs([
  'could not determine track dimensions, using defaults',
  "Closing' of undefined",
  "'Closing' of undefined",
]);

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

// Global unhandled promise rejection handler
if (typeof globalThis !== 'undefined') {
  const handler = (event: PromiseRejectionEvent | { reason: unknown }) => {
    const reason = 'reason' in event ? event.reason : event;
    logger.warn('[UnhandledRejection]', reason);
  };
  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('unhandledrejection', handler as EventListener);
  }
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    // 鸿蒙入口不用此 _layout，不加载 FontAwesome 字体以兼容鸿蒙构建
    ...((Platform.OS as string) !== 'harmony' ? require('@expo/vector-icons/FontAwesome').font : {}),
  });
  const [authFlagReady, setAuthFlagReady] = useState(false);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  // 等待快速标记位读取完成（AsyncStorage，通常 < 5ms），确保 isLoggedIn() 返回正确值
  useEffect(() => {
    earlyAuthPromise.then(() => setAuthFlagReady(true));
  }, []);

  useEffect(() => {
    if (loaded && authFlagReady) {
      SplashScreen.hideAsync();
    }
  }, [loaded, authFlagReady]);

  if (!loaded || !authFlagReady) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  // 尽早触发网络请求，以唤起 iOS「是否允许使用无线局域网与蜂窝数据」弹窗
  useEffect(() => {
    triggerNetworkPermissionPrompt();
  }, []);

  useEffect(() => {
    getSavedLocale().then((lng) => {
      if (lng) i18n.changeLanguage(lng);
    });
  }, []);

  useEffect(() => {
    localDb.initDb()
      .then(() => warmupMemoryCache(30))
      .catch(() => {});
    initAuthFromStorage()
      .then(() => initUserProfileFromStorage());
    registerReconnectListener();
    setupCallKit().catch(() => {});
    // Android 来电通知渠道初始化
    if (Platform.OS === 'android') {
      import('@/src/services/androidIncomingCall')
        .then((m) => m.ensureIncomingCallChannel())
        .catch(() => {});
    }
  }, []);

  // 监听登录态变化：登出时清除缓存；登录时启动会话监控 + 请求权限
  useEffect(() => {
    if (isLoggedIn()) {
      startSessionMonitor();
      // 冷启动已登录：延时请求权限（内部有持久化判断，已完成则不弹窗）
      const timer = setTimeout(() => requestInitPermissions(), 1500);
      return () => clearTimeout(timer);
    }
    const unsub = subscribeAuth(() => {
      if (!isLoggedIn()) {
        stopSessionMonitor();
        clearRcTokenCache();
        clearImCache();
        clearUserProfile();
        resetPermissionInitFlag();
      } else {
        startSessionMonitor();
        // 刚登录：延时请求权限
        setTimeout(() => requestInitPermissions(), 1500);
      }
    });
    return () => {
      unsub();
      stopSessionMonitor();
    };
  }, []);

  // App 从后台回前台时重新从本地恢复 token 与用户资料到内存
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        initAuthFromStorage().then(() => initUserProfileFromStorage());
      }
    });
    return () => sub.remove();
  }, []);

  // 推送：点击通知跳转审批详情（iOS Expo + Android 阿里云）
  useEffect(() => {
    const removeExpo = addNotificationResponseListener();
    const removeAliyun = addAliyunNotificationOpenListener();
    return () => {
      removeExpo();
      removeAliyun();
    };
  }, []);

  const stackContent = (
    <AppErrorBoundary>
    <MeetingProvider>
    <View style={{ flex: 1, position: 'relative' }}>
    <SessionKickedListener />
    <HarmonyCallRejectListener />
    <IncomingCallProvider>
    <CloudUploadProvider>
    <Stack screenOptions={{ detachInactiveScreens: false } as any}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="attendance" options={{ headerShown: false }} />
      <Stack.Screen name="approval" options={{ headerShown: false }} />
      <Stack.Screen name="report" options={{ headerShown: false }} />
      <Stack.Screen name="contact-detail" options={{ headerShown: false }} />
      <Stack.Screen name="org-structure" options={{ headerShown: false }} />
      <Stack.Screen name="saved-groups" options={{ headerShown: false }} />
      <Stack.Screen name="group" options={{ headerShown: false }} />
      <Stack.Screen name="im" options={{ headerShown: false }} />
      <Stack.Screen name="notify" options={{ headerShown: false }} />
      <Stack.Screen name="meeting" options={{ headerShown: false }} />
      <Stack.Screen name="cloud" options={{ headerShown: false }} />
      <Stack.Screen name="announcement" options={{ headerShown: false }} />
      <Stack.Screen name="news" options={{ headerShown: false }} />
      <Stack.Screen name="search" options={{ headerShown: false }} />
      <Stack.Screen name="scan" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="bi-callback" options={{ headerShown: false }} />
      <Stack.Screen name="agreement" options={{ headerShown: false }} />
      <Stack.Screen name="phone-code" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
    </Stack>
    </CloudUploadProvider>
    <MeetingFloatingOverlay />
    <MeetingConflictOverlay />
    </IncomingCallProvider>
    </View>
    </MeetingProvider>
    </AppErrorBoundary>
  );

  return (
    <QueryClientProvider client={queryClient}>
    <SafeAreaProvider>
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {(Platform.OS as string) === 'harmony' ? stackContent : <PaperProvider>{stackContent}</PaperProvider>}
    </ThemeProvider>
    </SafeAreaProvider>
    </QueryClientProvider>
  );
}
