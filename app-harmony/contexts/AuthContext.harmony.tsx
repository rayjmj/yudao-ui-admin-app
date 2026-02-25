/**
 * 鸿蒙端登录态：仅用 AsyncStorage（与 src/store/auth 同 key 同结构），便于后续对接真实 auth。
 * 不依赖 src/store/auth，避免拉入 userProfile 等主仓依赖。
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

  const login = useCallback(async (payload: { accessToken: string; refreshToken?: string; tenantId?: string | number | null; userId?: number | null }) => {
    const { accessToken, refreshToken, tenantId: tid, userId: uid } = payload;
    const stored: StoredAuth = {
      token: accessToken,
      refreshToken: refreshToken ?? null,
      tenantId: tid != null ? String(tid) : null,
      userId: uid ?? null,
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(stored));
    setIsLoggedIn(true);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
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
