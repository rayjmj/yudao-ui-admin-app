/**
 * 鉴权信息（与 Web 端共用同一 token）
 * 持久化到 AsyncStorage，启动时恢复；登录成功写入，登出清空。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearUserProfile } from '@/src/store/userProfile';

const AUTH_STORAGE_KEY = '@yudao_app_auth';

let token: string | null = null;
let refreshTokenValue: string | null = null;
let tenantId: string | null = null;
let userId: number | null = null;

type AuthListener = () => void;
const listeners: AuthListener[] = [];

function notifyAuthChange(): void {
  listeners.forEach((fn) => fn());
}

/** 订阅登录态变化（clearAuth/saveAuth 时触发），用于布局重渲染并跳转登录 */
export function subscribeAuth(listener: AuthListener): () => void {
  listeners.push(listener);
  return () => {
    const i = listeners.indexOf(listener);
    if (i >= 0) listeners.splice(i, 1);
  };
}

type StoredAuth = {
  token: string;
  refreshToken?: string | null;
  tenantId?: string | null;
  userId?: number | null;
};

export function getToken(): string | null {
  return token;
}

export function getRefreshToken(): string | null {
  return refreshTokenValue;
}

export function getTenantId(): string | null {
  return tenantId;
}

export function getUserId(): number | null {
  return userId;
}

export function setToken(value: string | null): void {
  token = value;
}

export function setRefreshTokenValue(value: string | null): void {
  refreshTokenValue = value;
}

export function setTenantId(value: string | null): void {
  tenantId = value;
}

export function setUserId(value: number | null): void {
  userId = value;
}

export function isLoggedIn(): boolean {
  return !!token;
}

/** 仅写内存，不写存储（用于恢复时） */
function setAuthInMemory(payload: StoredAuth | null): void {
  token = payload?.token ?? null;
  refreshTokenValue = payload?.refreshToken ?? null;
  tenantId = payload?.tenantId ?? null;
  userId = payload?.userId ?? null;
}

/**
 * 从本地存储恢复登录状态（App 启动时调用一次）
 */
export async function initAuthFromStorage(): Promise<void> {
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

/**
 * 登录成功后保存到内存并持久化
 */
export async function saveAuth(payload: {
  accessToken: string;
  refreshToken?: string;
  tenantId?: string | number | null;
  userId?: number | null;
}): Promise<void> {
  const { accessToken, refreshToken: rt, tenantId: tid, userId: uid } = payload;
  setToken(accessToken);
  setRefreshTokenValue(rt ?? null);
  setTenantId(tid != null ? String(tid) : null);
  setUserId(uid ?? null);
  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token: accessToken,
      refreshToken: rt ?? null,
      tenantId: tid != null ? String(tid) : null,
      userId: uid ?? null,
    } as StoredAuth)
  );
  notifyAuthChange();
}

/**
 * 刷新 Token 后更新存储（仅更新 token 部分，保留其他信息）
 */
export async function updateTokens(accessToken: string, refreshToken: string): Promise<void> {
  setToken(accessToken);
  setRefreshTokenValue(refreshToken);
  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token: accessToken,
      refreshToken,
      tenantId,
      userId,
    } as StoredAuth)
  );
}

/**
 * 登出：清空内存与本地存储，并通知订阅方。
 * RC Token 缓存由 _layout.tsx 中的 subscribeAuth 监听器自动清理。
 * 跳转登录页由调用方或订阅方处理。
 */
export async function clearAuth(): Promise<void> {
  setAuthInMemory(null);
  notifyAuthChange();
  try {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // 存储清除失败不影响登出，内存已清空
  }
  await clearUserProfile();
}
