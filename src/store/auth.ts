/**
 * 鉴权信息（与 Web 端共用同一 token）
 * Tokens: SecureStore (iOS/Android) or encrypted AsyncStorage (HarmonyOS)
 * Non-sensitive data (tenantId, userId): AsyncStorage
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearUserProfile } from '@/src/store/userProfile';
import { setSecureItem, getSecureItem, deleteSecureItem } from '@/src/utils/secureStorage';

const AUTH_META_KEY = '@yudao_app_auth_meta';
const AUTH_HAS_TOKEN_KEY = '@yudao_app_has_token';
const TOKEN_KEY = 'yudao_token';
const REFRESH_TOKEN_KEY = 'yudao_refresh_token';
/** 旧版存储 key（优化前使用 AsyncStorage 明文存储），用于迁移 */
const LEGACY_AUTH_KEY = '@yudao_app_auth';

/** 快速标记位：标识是否有 token，用于启动时同步判断登录态，避免闪 login 页 */
let hasTokenFlag: boolean | null = null;

/**
 * 模块加载时立即启动快速标记位读取（AsyncStorage 比 SecureStore 快得多）
 * 这个 Promise 在任何组件 mount 之前就开始执行
 * 导出供 RootLayout 等待，确保 isLoggedIn() 在首次渲染前返回正确值
 */
export const earlyAuthPromise = AsyncStorage.getItem(AUTH_HAS_TOKEN_KEY)
  .then((val) => {
    if (val === '1') {
      hasTokenFlag = true;
    }
  })
  .catch(() => {});

/** initAuthFromStorage 完成的 Promise，供 api.ts 等待，避免初始化期间误触发登出 */
let _authInitResolve: () => void;
export const authInitPromise: Promise<void> = new Promise((resolve) => {
  _authInitResolve = resolve;
});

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

type StoredAuthMeta = {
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
  // 优先用快速标记位（启动时从 AsyncStorage 同步读取），避免 SecureStore 异步读取期间返回 false 导致闪 login 页
  if (hasTokenFlag !== null) {
    return hasTokenFlag;
  }
  return !!token;
}

/** 仅写内存，不写存储（用于恢复时） */
function setAuthInMemory(
  tokenVal: string | null,
  refreshTokenVal: string | null,
  meta: StoredAuthMeta | null
): void {
  token = tokenVal;
  refreshTokenValue = refreshTokenVal;
  tenantId = meta?.tenantId ?? null;
  userId = meta?.userId ?? null;
}

/**
 * 从本地存储恢复登录状态（App 启动时调用一次）
 * 1. 先快速读 AsyncStorage 的 hasToken 标记，让 isLoggedIn() 立即返回正确值
 * 2. 再从 SecureStore 读取真正的 token
 * 3. 兼容旧版：若 SecureStore 中无 token，回退读取旧 AsyncStorage key 并迁移
 */
export async function initAuthFromStorage(): Promise<void> {
  try {
    // 确保快速标记位已读取完成
    await earlyAuthPromise;

    const metaRaw = await AsyncStorage.getItem(AUTH_META_KEY);

    // 从 SecureStore 读取真正的 token
    const [tokenVal, refreshTokenVal] = await Promise.all([
      getSecureItem(TOKEN_KEY),
      getSecureItem(REFRESH_TOKEN_KEY),
    ]);
    if (tokenVal) {
      const meta = metaRaw ? (JSON.parse(metaRaw) as StoredAuthMeta) : null;
      setAuthInMemory(tokenVal, refreshTokenVal, meta);
      hasTokenFlag = null;
      // 补写快速标记位（已有 SecureStore token 但可能缺少标记的老用户）
      AsyncStorage.setItem(AUTH_HAS_TOKEN_KEY, '1').catch(() => {});
      _authInitResolve();
      return;
    }

    // 回退：从旧版 AsyncStorage 明文存储迁移
    const legacyRaw = await AsyncStorage.getItem(LEGACY_AUTH_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        token?: string;
        refreshToken?: string | null;
        tenantId?: string | null;
        userId?: number | null;
      };
      if (legacy?.token) {
        const legacyMeta: StoredAuthMeta = {
          tenantId: legacy.tenantId ?? null,
          userId: legacy.userId ?? null,
        };
        setAuthInMemory(legacy.token, legacy.refreshToken ?? null, legacyMeta);
        hasTokenFlag = null;
        // 迁移到 SecureStore，后台执行不阻塞启动
        Promise.all([
          setSecureItem(TOKEN_KEY, legacy.token),
          legacy.refreshToken ? setSecureItem(REFRESH_TOKEN_KEY, legacy.refreshToken) : Promise.resolve(),
          AsyncStorage.setItem(AUTH_META_KEY, JSON.stringify(legacyMeta)),
          AsyncStorage.setItem(AUTH_HAS_TOKEN_KEY, '1'),
          AsyncStorage.removeItem(LEGACY_AUTH_KEY),
        ]).catch(() => {});
        _authInitResolve();
        return;
      }
    }

    hasTokenFlag = null;
    setAuthInMemory(null, null, null);
  } catch {
    hasTokenFlag = null;
    setAuthInMemory(null, null, null);
  }
  _authInitResolve();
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
  await Promise.all([
    setSecureItem(TOKEN_KEY, accessToken),
    rt ? setSecureItem(REFRESH_TOKEN_KEY, rt) : deleteSecureItem(REFRESH_TOKEN_KEY),
    AsyncStorage.setItem(
      AUTH_META_KEY,
      JSON.stringify({
        tenantId: tid != null ? String(tid) : null,
        userId: uid ?? null,
      } as StoredAuthMeta)
    ),
    AsyncStorage.setItem(AUTH_HAS_TOKEN_KEY, '1'),
    // 兼容鸿蒙端 AuthContext.harmony 读取旧 key
    AsyncStorage.setItem(
      LEGACY_AUTH_KEY,
      JSON.stringify({
        token: accessToken,
        refreshToken: rt ?? null,
        tenantId: tid != null ? String(tid) : null,
        userId: uid ?? null,
      })
    ),
  ]);
  notifyAuthChange();
}

/**
 * 刷新 Token 后更新存储（仅更新 token 部分，保留其他信息）
 */
export async function updateTokens(accessToken: string, refreshToken: string): Promise<void> {
  setToken(accessToken);
  setRefreshTokenValue(refreshToken);
  await Promise.all([
    setSecureItem(TOKEN_KEY, accessToken),
    setSecureItem(REFRESH_TOKEN_KEY, refreshToken),
    // 兼容鸿蒙端 AuthContext.harmony
    AsyncStorage.setItem(
      LEGACY_AUTH_KEY,
      JSON.stringify({
        token: accessToken,
        refreshToken,
        tenantId,
        userId,
      })
    ),
  ]);
}

/**
 * 登出：清空内存与本地存储，并通知订阅方。
 * RC Token 缓存由 _layout.tsx 中的 subscribeAuth 监听器自动清理。
 * 跳转登录页由调用方或订阅方处理。
 */
export async function clearAuth(): Promise<void> {
  hasTokenFlag = null;
  setAuthInMemory(null, null, null);
  notifyAuthChange();
  try {
    await Promise.all([
      deleteSecureItem(TOKEN_KEY),
      deleteSecureItem(REFRESH_TOKEN_KEY),
      AsyncStorage.removeItem(AUTH_META_KEY),
      AsyncStorage.removeItem(AUTH_HAS_TOKEN_KEY),
      AsyncStorage.removeItem(LEGACY_AUTH_KEY),
    ]);
  } catch {
    // 存储清除失败不影响登出，内存已清空
  }
  await clearUserProfile();
}
