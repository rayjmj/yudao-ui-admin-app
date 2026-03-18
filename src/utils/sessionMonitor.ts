/**
 * 单设备登录 - 会话监控服务
 *
 * 监控策略（双保险）：
 * 1. 心跳轮询：每 60s 检查一次 token 有效性（兜底）
 * 2. API 401 拦截：任意请求返回 401 + "其他设备登录" 时立即触发
 *
 * 被踢出时：
 * 1. 清除本地登录态
 * 2. 触发全局事件，UI 层弹出提示
 * 3. 跳转登录页
 */
import { AppState, type AppStateStatus, DeviceEventEmitter } from 'react-native';
import { get } from '@/src/services/api';
import { clearAuth, isLoggedIn, getToken } from '@/src/store/auth';
import { clearImCache } from '@/src/services/im/imCache';
import { clearRcTokenCache } from '@/src/services/im/rocketChat';
import { clearUserProfile } from '@/src/store/userProfile';

/** 被踢出事件名（UI 层监听此事件弹出提示） */
export const SESSION_KICKED_EVENT = 'SessionKickedOut';

/** 被踢出原因 */
export type KickedReason = {
  deviceName?: string;
  deviceType?: string;
  loginTime?: string;
};

const HEARTBEAT_INTERVAL_MS = 60 * 1000; // 60 秒
const FOREGROUND_CHECK_DELAY_MS = 2000;  // 回前台后延迟 2s 检查

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let isMonitoring = false;

/**
 * 检查当前会话是否仍然有效
 * 返回 null 表示有效，返回 KickedReason 表示已被踢出
 */
async function checkSession(): Promise<KickedReason | null> {
  if (!isLoggedIn() || !getToken()) return null;

  try {
    await get('/system/auth/check-session');
    return null; // 有效
  } catch (e: unknown) {
    const msg = (e as Error)?.message ?? '';
    // 后端返回"已在其他设备登录"的特定错误
    if (msg.includes('其他设备') || msg.includes('kicked') || msg.includes('single')) {
      return {}; // 被踢出，具体信息从 msg 解析
    }
    // 普通网络错误不处理
    return null;
  }
}

/**
 * 执行被踢出流程
 */
async function handleKickedOut(reason: KickedReason): Promise<void> {
  if (!isLoggedIn()) return; // 已经登出，避免重复处理

  // 1. 清除所有本地状态
  await Promise.allSettled([
    clearAuth(),
    clearImCache(),
    clearUserProfile(),
  ]);
  clearRcTokenCache();

  // 2. 通知 UI 层弹出提示并跳转登录页
  DeviceEventEmitter.emit(SESSION_KICKED_EVENT, reason);
}

/**
 * 启动会话监控（登录成功后调用）
 */
export function startSessionMonitor(): void {
  if (isMonitoring) return;
  isMonitoring = true;

  // 心跳轮询
  heartbeatTimer = setInterval(async () => {
    const reason = await checkSession();
    if (reason !== null) {
      await handleKickedOut(reason);
    }
  }, HEARTBEAT_INTERVAL_MS);

  // App 回前台时立即检查一次
  appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      setTimeout(async () => {
        if (!isLoggedIn()) return;
        const reason = await checkSession();
        if (reason !== null) {
          await handleKickedOut(reason);
        }
      }, FOREGROUND_CHECK_DELAY_MS);
    }
  });
}

/**
 * 停止会话监控（登出时调用）
 */
export function stopSessionMonitor(): void {
  isMonitoring = false;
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
 * 供 API 层调用：当任意请求返回"其他设备登录"时触发
 * 比心跳更实时，是第一道防线
 */
export async function notifyKickedByOtherDevice(reason?: KickedReason): Promise<void> {
  await handleKickedOut(reason ?? {});
}
