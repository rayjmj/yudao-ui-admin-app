/**
 * 鸿蒙端登录态：仅用 AsyncStorage（与 src/store/auth 同 key 同结构），便于后续对接真实 auth。
 * 不依赖 src/store/auth，避免拉入 userProfile 等主仓依赖。
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  initAuthFromStorage as initSharedAuth,
  subscribeAuth as subscribeSharedAuth,
  isLoggedIn as isSharedLoggedIn,
  saveAuth as saveSharedAuth,
  clearAuth as clearSharedAuth,
} from '@/src/store/auth';
import { initUserProfileFromStorage, clearUserProfile } from '@/src/store/userProfile';

const AUTH_STORAGE_KEY = '@yudao_app_auth';

type StoredAuth = {
  token: string;
  refreshToken?: string | null;
  tenantId?: string | null;
  userId?: number | null;
};

// 鸿蒙侧自维护一份轻量登录态，不直接依赖 src/store/auth，避免拉入多余依赖。
let token: string | null = null;
let refreshTokenValue: string | null = null;
let tenantId: string | null = null;
let userId: number | null = null;

type AuthListener = () => void;
const listeners: AuthListener[] = [];

function notifyAuthChange(): void {
  listeners.forEach((fn) => fn());
}

function subscribeAuth(listener: AuthListener): () => void {
  listeners.push(listener);
  return () => {
    const i = listeners.indexOf(listener);
    if (i >= 0) listeners.splice(i, 1);
  };
}

function getToken(): string | null {
  return token;
}

function setAuthInMemory(payload: StoredAuth | null): void {
  token = payload?.token ?? null;
  refreshTokenValue = payload?.refreshToken ?? null;
  tenantId = payload?.tenantId ?? null;
  userId = payload?.userId ?? null;
}

async function initAuthFromStorage(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      setAuthInMemory(null);
      return;
    }
    const payload = JSON.parse(raw) as StoredAuth;
    if (payload?.token) {
      setAuthInMemory(payload);
    } else {
      setAuthInMemory(null);
    }
  } catch {
    setAuthInMemory(null);
  }
}

async function saveAuth(payload: {
  accessToken: string;
  refreshToken?: string;
  tenantId?: string | number | null;
  userId?: number | null;
}): Promise<void> {
  const { accessToken, refreshToken: rt, tenantId: tid, userId: uid } = payload;
  token = accessToken;
  refreshTokenValue = rt ?? null;
  tenantId = tid != null ? String(tid) : null;
  userId = uid ?? null;
  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token: accessToken,
      refreshToken: rt ?? null,
      tenantId: tid != null ? String(tid) : null,
      userId: uid ?? null,
    } as StoredAuth),
  );
  // 同步到 src/store/auth，否则 API 请求 getToken() 取不到 token
  await saveSharedAuth({ accessToken, refreshToken: rt ?? undefined, tenantId: tid, userId: uid });
  notifyAuthChange();
}

async function clearAuth(): Promise<void> {
  setAuthInMemory(null);
  notifyAuthChange();
  try {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // 存储清除失败不影响登出，内存已清空
  }
  await clearSharedAuth();
}

type AuthContextValue = {
  authReady: boolean;
  isLoggedIn: boolean;
  login: (payload: { accessToken: string; refreshToken?: string; tenantId?: string | number | null; userId?: number | null }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const loadFromStorage = useCallback(async () => {
    const timeout = setTimeout(() => setAuthReady(true), 3000);
    try {
      await initAuthFromStorage();
      await initSharedAuth();
      await initUserProfileFromStorage();
      const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const payload = JSON.parse(raw) as StoredAuth;
        setIsLoggedIn(!!payload?.token);
      } else {
        setIsLoggedIn(false);
      }
    } catch {
      setIsLoggedIn(false);
    } finally {
      clearTimeout(timeout);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  useEffect(() => {
    const unsub = subscribeAuth(() => setIsLoggedIn(!!getToken()));
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = subscribeSharedAuth(() => {
      const loggedIn = isSharedLoggedIn();
      setIsLoggedIn(loggedIn);
      if (!loggedIn) setAuthInMemory(null);
    });
    return unsub;
  }, []);

  const login = useCallback(async (payload: { accessToken: string; refreshToken?: string; tenantId?: string | number | null; userId?: number | null }) => {
    await saveAuth({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      tenantId: payload.tenantId,
      userId: payload.userId,
    });
    setIsLoggedIn(true);
    // 登录成功后清除旧的 IM 缓存，确保消息列表重新加载（与 iOS/Android 一致）
    import('@/src/services/im/imCache')
      .then((m) => m.clearImCache())
      .catch(() => {});
    import('@/src/services/im/rocketChat')
      .then((m) => m.clearRcTokenCache())
      .catch(() => {});
    // 登录成功后拉取后端推送偏好，覆盖本地，保证多端一致
    import('@/src/utils/pushPreferences')
      .then((m) => m.getPushPreferences())
      .catch(() => {});
    // 登录成功后尝试注册推送并上报 token（华为 Push Kit 集成后生效）
    import('@/src/utils/notificationSetup.harmony')
      .then((m) => m.registerForPushNotificationsAsync())
      .catch(() => {});
    // 启动会话监控（单设备登录）
    import('@/src/utils/sessionMonitor')
      .then((m) => m.startSessionMonitor())
      .catch(() => {});
  }, []);

  const logout = useCallback(async () => {
    // 停止会话监控
    import('@/src/utils/sessionMonitor')
      .then((m) => m.stopSessionMonitor())
      .catch(() => {});
    // 清除 JPush 别名，停止接收定向推送
    import('@/src/utils/notificationSetup.harmony')
      .then((m) => m.clearHarmonyPushAlias())
      .catch(() => {});
    // 重置权限初始化标记，下次登录重新走授权流程
    import('@/src/utils/initPermissions')
      .then((m) => m.resetPermissionInitFlag())
      .catch(() => {});
    await clearAuth();
    await clearUserProfile();
    setIsLoggedIn(false);
  }, []);

  const value: AuthContextValue = { authReady, isLoggedIn, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
