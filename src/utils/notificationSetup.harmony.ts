/**
 * 鸿蒙端推送：对接 HuaweiPushModule 原生 TurboModule
 * 原生模块当前为占位（getToken 返回空），接入 @ohos.push 后即可获取真实 Token。
 */
import { Platform, NativeModules, TurboModuleRegistry } from 'react-native';
import { savePushToken } from '@/src/services/push.harmony';
import { isLoggedIn } from '@/src/store/auth';

const isHarmony = (Platform as { OS?: string }).OS === 'harmony';

function getHuaweiPushModule(): {
  getToken: (cb: (err: string | null, token: string | null) => void) => void;
  addNotificationOpenedListener: (cb: (extras: object) => void) => void;
  removeNotificationOpenedListener: () => void;
  getPendingNotificationExtras?: (cb: (extras: object | null) => void) => void;
} | null {
  if (!isHarmony) return null;
  try {
    const mod =
      (TurboModuleRegistry as { get?: (n: string) => unknown }).get?.('HuaweiPushModule') ??
      (NativeModules as { HuaweiPushModule?: unknown }).HuaweiPushModule;
    return mod as typeof getHuaweiPushModule extends () => infer R ? R : never;
  } catch {
    return null;
  }
}

/**
 * 请求推送权限并获取 Token（鸿蒙端）
 * 调用 HuaweiPushModule.getToken()，有 token 且已登录则上报后端。
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  try {
    const mod = getHuaweiPushModule();
    if (!mod) return null;
    return new Promise<string | null>((resolve) => {
      mod.getToken((err: string | null, token: string | null) => {
        if (err || !token?.trim()) {
          resolve(null);
          return;
        }
        if (isLoggedIn()) {
          savePushToken(token.trim(), 'harmony').catch(() => {});
        }
        resolve(token.trim());
      });
    });
  } catch {
    return null;
  }
}

/** 判断是否为 IM 推送（RC Push Gateway） */
function isRcPushData(extras: Record<string, unknown> | undefined): boolean {
  return !!(extras && (extras.ejson || extras.rid));
}

/**
 * 监听「点击通知」跳转（鸿蒙端）
 * 注册 HuaweiPushModule 的 addNotificationOpenedListener，解析 extras 路由。
 */
export function addNotificationResponseListener(): () => void {
  const mod = getHuaweiPushModule();
  if (!mod) return () => {};

  const { navigateFromNotificationExtras } = require('@/src/platform/harmonyNavigationRef');

  const handler = (extras: object) => {
    const data = extras as Record<string, unknown>;
    let resolved = data;
    if (isRcPushData(data) && data?.ejson && typeof data.ejson === 'string') {
      try {
        resolved = { ...data, ...JSON.parse(data.ejson) };
      } catch {
        // ignore
      }
    }
    navigateFromNotificationExtras(resolved);
  };

  mod.addNotificationOpenedListener(handler);
  return () => mod.removeNotificationOpenedListener();
}

/**
 * 冷启动时拉取 pending extras 并导航
 * 在 NavigationContainer onReady 后调用
 */
export function checkPendingNotificationExtrasOnReady(): void {
  const mod = getHuaweiPushModule();
  if (!mod?.getPendingNotificationExtras) return;
  mod.getPendingNotificationExtras((extras) => {
    if (!extras || typeof extras !== 'object') return;
    const data = extras as Record<string, unknown>;
    let resolved = data;
    if (isRcPushData(data) && data?.ejson && typeof data.ejson === 'string') {
      try {
        resolved = { ...data, ...JSON.parse(data.ejson) };
      } catch {
        // ignore
      }
    }
    const { navigateFromNotificationExtras } = require('@/src/platform/harmonyNavigationRef');
    navigateFromNotificationExtras(resolved);
  });
}
