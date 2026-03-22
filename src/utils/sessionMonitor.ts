/**
 * 单设备登录 - 会话监控服务
 *
 * 三重检测策略：
 * 1. API 401 拦截（api.ts）：任意请求命中被踢关键字 → 即时触发
 * 2. 心跳轮询：每 15s 调用 check-session（@PermitAll，直达 controller）
 * 3. WebSocket：RC 重连 auth 失败 / 断连时触发即时检查
 *
 * 事件类型：
 * - SESSION_KICKED_EVENT：被其他设备踢出（弹出专用提示）
 * - SESSION_EXPIRED_EVENT：登录过期/刷新失败（弹出通用提示）
 */
import { AppState, type AppStateStatus, DeviceEventEmitter } from 'react-native';
import { config } from '@/src/config';
import { tryRefreshAccessToken, KickedOutError } from '@/src/services/authRefresh';
import { clearAuth, isLoggedIn, getToken, getTenantId } from '@/src/store/auth';
import { clearImCache } from '@/src/services/im/imCache';
import { clearRcTokenCache } from '@/src/services/im/rocketChat';
import { clearUserProfile } from '@/src/store/userProfile';
import { Platform } from 'react-native';

export const SESSION_KICKED_EVENT = 'SessionKickedOut';
export const SESSION_EXPIRED_EVENT = 'SessionExpired';

const KICKED_KEYWORD = '已在其他设备登录';

export type KickedReason = {
  deviceName?: string;
  deviceType?: string;
  loginTime?: string;
};

const HEARTBEAT_INTERVAL_MS = 15_000;

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let isMonitoring = false;
let isHandling = false; // 防止并发处理

/**
 * 直接用原生 fetch 调用 check-session（不经由 api.request），以拿到原始 msg 区分被踢/其它 401。
 */
async function checkSessionRaw(): Promise<'valid' | 'kicked' | 'expired' | 'error'> {
  if (!isLoggedIn() || !getToken()) return 'error';

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Platform': Platform.OS,
    };
    const t = getToken();
    if (t) headers['Authorization'] = `Bearer ${t}`;
    const tid = getTenantId();
    if (tid) headers['tenant-id'] = tid;

    const url = `${config.API_BASE_URL}/system/auth/check-session`;
    const res = await fetch(url, { method: 'GET', headers });
    const text = await res.text();
    if (!text.trim()) return 'error';

    const json = JSON.parse(text) as { code?: number; msg?: string; data?: unknown };
    if (json.code === 0 || json.code === 200) return 'valid';

    if (json.code === 401) {
      if (json.msg?.includes(KICKED_KEYWORD)) return 'kicked';
      return 'expired';
    }
    return 'error';
  } catch {
    return 'error';
  }
}

async function handleKickedOut(): Promise<void> {
  if (isHandling || !isLoggedIn()) return;
  isHandling = true;
  DeviceEventEmitter.emit(SESSION_KICKED_EVENT, {} as KickedReason);
  stopSessionMonitor();
}

async function handleSessionExpired(): Promise<void> {
  if (isHandling || !isLoggedIn()) return;
  isHandling = true;
  DeviceEventEmitter.emit(SESSION_EXPIRED_EVENT);
  stopSessionMonitor();
}

async function doHeartbeatCheck(): Promise<void> {
  if (!isLoggedIn()) return;
  const result = await checkSessionRaw();
  if (result === 'kicked') {
    await handleKickedOut();
  } else if (result === 'expired') {
    let refreshed = false;
    try {
      refreshed = await tryRefreshAccessToken();
    } catch (e) {
      if (e instanceof KickedOutError) {
        await handleKickedOut();
        return;
      }
    }
    if (!refreshed) {
      await handleSessionExpired();
      return;
    }
    const again = await checkSessionRaw();
    if (again === 'kicked') await handleKickedOut();
    else if (again === 'expired') await handleSessionExpired();
  }
}

export function startSessionMonitor(): void {
  if (isMonitoring) return;
  isMonitoring = true;
  isHandling = false;

  heartbeatTimer = setInterval(doHeartbeatCheck, HEARTBEAT_INTERVAL_MS);

  appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active' && isLoggedIn()) {
      doHeartbeatCheck();
    }
  });
}

export function stopSessionMonitor(): void {
  isMonitoring = false;
  isHandling = false;
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
}

/**
 * 供弹窗确认后调用：清理登录态并跳转登录页
 */
export async function confirmSessionEnd(): Promise<void> {
  await Promise.allSettled([clearAuth(), clearImCache(), clearUserProfile()]);
  clearRcTokenCache();
  isHandling = false;
}

/**
 * 供 API 层调用：被其他设备踢出
 */
export async function notifyKickedByOtherDevice(reason?: KickedReason): Promise<void> {
  await handleKickedOut();
}

/**
 * 供 API 层调用：登录过期（refresh 失败）
 */
export async function notifySessionExpired(): Promise<void> {
  await handleSessionExpired();
}

/**
 * 供 WebSocket 层调用：连接异常时立即触发一次心跳检查
 */
export function triggerImmediateCheck(): void {
  if (isLoggedIn()) doHeartbeatCheck();
}
