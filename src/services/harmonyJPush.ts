/**
 * 鸿蒙端 JPush 推送集成
 *
 * 提供：
 * 1. JPush 初始化 + 设备注册（获取 registrationId 上报后端）
 * 2. 通知接收/点击监听
 * 3. 本地通知（用于来电弹窗 — 鸿蒙端 CallKit 等价方案）
 * 4. 通知分组（按 threadId 聚合同类通知）
 *
 * 基于 @react-native-oh-tpl/jpush-react-native（API 兼容 jpush-react-native）
 * 包未安装时所有方法静默降级。
 */
import { Platform } from 'react-native';
import { resolveThreadId, resolveAndroidChannelId } from '@/src/utils/notificationGroup';

const isHarmony = (Platform.OS as string) === 'harmony';

// ---------- JPush 模块类型 ----------
interface JPushModule {
  init: () => void;
  setAlias: (alias: { sequence: number; alias: string }) => void;
  deleteAlias: (opts: { sequence: number }) => void;
  getRegistrationID: (cb: (result: { registerID: string }) => void) => void;
  addConnectEventListener: (cb: (result: { connectEnable: boolean }) => void) => void;
  addNotificationListener: (cb: (result: JPushNotification) => void) => void;
  addOpenNotificationListener: (cb: (result: JPushNotification) => void) => void;
  addLocalNotificationListener?: (cb: (result: JPushNotification) => void) => void;
  addLocalNotification: (notification: JPushLocalNotification) => void;
  removeLocalNotification?: (opts: { id: number }) => void;
  clearAllNotifications?: () => void;
  setBadge?: (badge: { badge: number; appBadge: number }) => void;
}

export interface JPushNotification {
  messageID?: string;
  title?: string;
  content?: string;
  extras?: Record<string, unknown>;
  notificationEventType?: string; // 'notificationArrived' | 'notificationOpened'
}

interface JPushLocalNotification {
  id: number;
  title: string;
  content: string;
  extras?: Record<string, unknown>;
  fireTime?: number;
  badge?: number;
  sound?: string;
  subtitle?: string;
  /** 通知分组键 — 同 group 的通知折叠显示 */
  group?: string;
  /** 通知优先级 (Android/鸿蒙): 0=默认, 1=高, 2=最高 */
  priority?: number;
}

// ---------- 模块获取 ----------
let _jpush: JPushModule | null = null;
let _initialized = false;

function getJPush(): JPushModule | null {
  if (_jpush) return _jpush;
  if (!isHarmony) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-oh-tpl/jpush-react-native');
    _jpush = (mod.default ?? mod) as JPushModule;
    return _jpush;
  } catch {
    return null;
  }
}

/** JPush 是否可用 */
export function isJPushAvailable(): boolean {
  return isHarmony && getJPush() !== null;
}

// ---------- 初始化 ----------
export type JPushEventHandlers = {
  onNotificationReceived?: (notification: JPushNotification) => void;
  onNotificationOpened?: (notification: JPushNotification) => void;
};

/**
 * 初始化 JPush（鸿蒙端 App 启动后调用一次）
 * @returns registrationId（设备唯一标识），用于上报后端
 */
export async function setupJPush(
  handlers?: JPushEventHandlers
): Promise<string | null> {
  if (_initialized) return getRegistrationId();
  const jpush = getJPush();
  if (!jpush) return null;

  try {
    jpush.init();
    _initialized = true;

    // 连接状态
    jpush.addConnectEventListener((result) => {
      if (__DEV__) {
        console.log('[JPush] connect:', result.connectEnable);
      }
    });

    // 通知到达（前台）
    jpush.addNotificationListener((result) => {
      handlers?.onNotificationReceived?.(result);
    });

    // 通知点击（打开 App）
    jpush.addOpenNotificationListener((result) => {
      handlers?.onNotificationOpened?.(result);
    });

    // 本地通知点击
    jpush.addLocalNotificationListener?.((result) => {
      handlers?.onNotificationOpened?.(result);
    });

    return getRegistrationId();
  } catch {
    return null;
  }
}

/** 获取 registrationId */
export function getRegistrationId(): Promise<string | null> {
  const jpush = getJPush();
  if (!jpush) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      jpush.getRegistrationID((result) => {
        resolve(result?.registerID?.trim() || null);
      });
    } catch {
      resolve(null);
    }
  });
}

/** 设置别名（用于定向推送） */
export function setJPushAlias(alias: string): void {
  const jpush = getJPush();
  if (!jpush || !alias) return;
  try {
    jpush.setAlias({ sequence: 1, alias });
  } catch { /* ignore */ }
}

/** 清除别名（登出时调用） */
export function clearJPushAlias(): void {
  const jpush = getJPush();
  if (!jpush) return;
  try {
    jpush.deleteAlias({ sequence: 2 });
  } catch { /* ignore */ }
}

// ---------- 通知分组 ----------

/**
 * 解析 JPush extras 中的通知分组键
 * 复用 notificationGroup.ts 的 resolveThreadId 逻辑
 */
export function resolveJPushGroup(extras: Record<string, unknown> | undefined): string {
  return resolveThreadId(extras);
}

// ---------- 本地通知（来电弹窗） ----------

const INCOMING_CALL_NOTIFICATION_BASE_ID = 900000;

/**
 * 显示来电本地通知（鸿蒙 CallKit 等价方案）
 * 高优先级通知，用户点击后进入 App 来电页面
 */
export function showIncomingCallNotification(
  callId: number,
  callerName: string,
  mode: 'audio' | 'video'
): void {
  const jpush = getJPush();
  if (!jpush || !_initialized) return;

  const isVideo = mode === 'video';
  const title = isVideo ? '📹 视频来电' : '📞 语音来电';
  const content = `${callerName || '未知用户'} 邀请您${isVideo ? '视频' : '语音'}通话`;

  try {
    jpush.addLocalNotification({
      id: INCOMING_CALL_NOTIFICATION_BASE_ID + callId,
      title,
      content,
      extras: {
        type: 'incoming_call',
        callId,
        callerName,
        mode,
      },
      priority: 2, // 最高优先级
      sound: 'default',
      group: 'incoming_call',
    });
  } catch { /* ignore */ }
}

/**
 * 清除来电通知（接听/拒绝/超时后调用）
 */
export function dismissIncomingCallNotification(callId: number): void {
  const jpush = getJPush();
  if (!jpush || !_initialized) return;
  try {
    jpush.removeLocalNotification?.({
      id: INCOMING_CALL_NOTIFICATION_BASE_ID + callId,
    });
  } catch { /* ignore */ }
}

/** 清除所有通知角标 */
export function clearJPushBadge(): void {
  const jpush = getJPush();
  if (!jpush) return;
  try {
    jpush.setBadge?.({ badge: 0, appBadge: 0 });
  } catch { /* ignore */ }
}
