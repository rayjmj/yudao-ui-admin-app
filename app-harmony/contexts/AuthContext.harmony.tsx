/**
 * 鸿蒙端登录态：仅用 AsyncStorage（与 src/store/auth 同 key 同结构），便于后续对接真实 auth。
 * 不依赖 src/store/auth，避免拉入 userProfile 等主仓依赖。
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initAuthFromStorage, saveAuth, clearAuth, getToken, subscribeAuth } from '@/src/store/auth';

const AUTH_STORAGE_KEY = '@yudao_app_auth';

type StoredAuth = {
  token: string;
  refreshToken?: string | null;
  tenantId?: string | null;
  userId?: number | null;
};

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
    try {
      await initAuthFromStorage();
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

  const login = useCallback(async (payload: { accessToken: string; refreshToken?: string; tenantId?: string | number | null; userId?: number | null }) => {
    await saveAuth({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      tenantId: payload.tenantId,
      userId: payload.userId,
    });
    setIsLoggedIn(true);
  }, []);

  const logout = useCallback(async () => {
    await clearAuth();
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
