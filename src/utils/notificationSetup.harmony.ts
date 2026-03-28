/**
 * 鸿蒙端推送：对接 JPush (@react-native-oh-tpl/jpush-react-native)
 *
 * 功能：
 * 1. 初始化 JPush + 获取 registrationId 上报后端
 * 2. 通知点击跳转（审批/IM/会议等）
 * 3. 冷启动通知 extras 处理
 *
 * 与 iOS/Android 的 notificationSetup.ts 对等，提供相同的导出接口。
 */
import { Platform } from 'react-native';
import { isLoggedIn, getUserId } from '@/src/store/auth';
import { savePushToken } from '@/src/services/push.harmony';
import {
  setupJPush,
  setJPushAlias,
  clearJPushAlias,
  isJPushAvailable,
  type JPushNotification,
} from '@/src/services/harmonyJPush';

const isHarmony = (Platform.OS as string) === 'harmony';

let _setupDone = false;

/**
 * 请求推送权限并获取 Token（鸿蒙端）
 * 初始化 JPush，获取 registrationId 上报后端，设置用户别名。
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!isHarmony) return null;
  if (_setupDone) return null;
  _setupDone = true;

  try {
    const regId = await setupJPush({
      onNotificationReceived: (_notification: JPushNotification) => {
        // 前台收到通知 — 目前不需要额外处理，系统会自动显示
      },
      onNotificationOpened: (notification: JPushNotification) => {
        // 用户点击通知 — 导航到对应页面
        handleNotificationOpened(notification);
      },
    });

    if (regId && isLoggedIn()) {
      // 上报 registrationId 到后端
      savePushToken(regId, 'harmony').catch(() => {});
      // 设置别名（用户 ID），便于后端定向推送
      const userId = getUserId();
      if (userId) {
        setJPushAlias(`user_${userId}`);
      }
    }

    return regId;
  } catch {
    return null;
  }
}

/** 登出时清除别名 */
export function clearHarmonyPushAlias(): void {
  clearJPushAlias();
}

// ---------- 通知点击处理 ----------

function handleNotificationOpened(notification: JPushNotification): void {
  const extras = notification.extras;
  if (!extras || typeof extras !== 'object') return;

  // 来电通知：不导航，由 IncomingCallContext 管理
  if (extras.type === 'incoming_call') return;

  // IM 推送（RC Push Gateway）：解析 ejson
  let resolved: Record<string, unknown> = { ...extras };
  if ((extras.ejson || extras.rid) && extras.ejson && typeof extras.ejson === 'string') {
    try {
      resolved = { ...extras, ...JSON.parse(extras.ejson as string) };
    } catch { /* ignore */ }
  }

  try {
    const { navigateFromNotificationExtras } = require('@/src/platform/harmonyNavigationRef');
    navigateFromNotificationExtras(resolved);
  } catch { /* ignore */ }
}

/**
 * 监听「点击通知」跳转（鸿蒙端）
 * 兼容旧接口 — 实际监听在 setupJPush 中完成，这里返回空清理函数。
 * App.harmony.tsx 中调用。
 */
export function addNotificationResponseListener(): () => void {
  // JPush 的监听在 setupJPush 中注册，这里确保初始化
  if (!_setupDone && isHarmony && isJPushAvailable()) {
    registerForPushNotificationsAsync().catch(() => {});
  }
  return () => {};
}

/**
 * 冷启动时检查待处理通知
 * 在 NavigationContainer onReady 后调用
 */
export function checkPendingNotificationExtrasOnReady(): void {
  // JPush 冷启动通知会自动通过 addOpenNotificationListener 触发
  // 确保初始化已完成
  if (!_setupDone && isHarmony && isJPushAvailable()) {
    registerForPushNotificationsAsync().catch(() => {});
  }
}
