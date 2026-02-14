import '@/src/suppressKeepAwakeError';

import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { initAuthFromStorage, isLoggedIn } from '@/src/store/auth';
import {
  addAliyunNotificationOpenListener,
  addNotificationResponseListener,
  registerForPushNotificationsAsync,
} from '@/src/utils/notificationSetup';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    initAuthFromStorage().then(() => setAuthReady(true));
  }, []);

  // App 从后台回前台时重新从本地恢复 token 到内存
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        initAuthFromStorage();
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

  // 登录状态下请求推送权限并上报 Token
  useEffect(() => {
    if (!authReady || !isLoggedIn()) return;
    registerForPushNotificationsAsync();
  }, [authReady]);

  if (!authReady) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="attendance" options={{ headerShown: false }} />
        <Stack.Screen name="approval" options={{ headerShown: false }} />
        <Stack.Screen name="report" options={{ headerShown: false }} />
        <Stack.Screen name="contact-detail" options={{ headerShown: false }} />
        <Stack.Screen name="notify" options={{ headerShown: false }} />
        <Stack.Screen name="meeting" options={{ headerShown: false }} />
        <Stack.Screen name="cloud" options={{ headerShown: false }} />
        <Stack.Screen name="announcement" options={{ headerShown: false }} />
        <Stack.Screen name="news" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="phone-code" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
