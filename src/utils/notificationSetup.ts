/**
 * 推送通知：权限请求、Token 上报、点击通知跳转
 *
 * 推送架构（两条独立通道，互不干扰）：
 * ┌──────────────────────────────────────────────────────────────────┐
 * │ 通道一：审批 / 站内信 → yudao 后端 → Expo Push(iOS) / 阿里云(Android) │
 * │ 通道二：IM 聊天消息   → Rocket.Chat 服务端 → RC Push Gateway(APNs+FCM) │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * - 审批/站内信推送：App 上报 Token 给 yudao 后端，由后端通过 Expo/阿里云发送。
 * - IM 离线推送：由 RC 服务端通过 Push Gateway 自动完成，App 无需额外注册 token 给 RC。
 * - Android 使用阿里云官方库 aliyun-react-native-push（需先 initPush，再 getDeviceId / 监听点击）。
 */
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { config } from '@/src/config';
import { savePushToken } from '@/src/services/push';
import { isLoggedIn } from '@/src/store/auth';
import { getPushPreferences } from '@/src/utils/pushPreferences';
import type { PushPreferences } from '@/src/utils/pushPreferences';
import { resolveThreadId, resolveAndroidChannelId, ensureAndroidNotificationChannels } from '@/src/utils/notificationGroup';

// 前台通知：根据用户偏好控制声音/震动，并设置 threadId 实现分组折叠
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const prefs = await getPushPreferences();
    const data = notification.request.content.data as Record<string, unknown> | undefined;
    const threadId = resolveThreadId(data);
    return {
      shouldShowAlert: prefs.enabled,
      shouldPlaySound: prefs.enabled && prefs.sound,
      shouldShowBanner: prefs.enabled,
      shouldShowList: prefs.enabled,
      shouldSetBadge: prefs.enabled,
      // iOS 前台通知分组（threadIdentifier 映射到 threadId）
      ...(Platform.OS === 'ios' && { categoryIdentifier: threadId }),
    };
  },
});

/** Android：按偏好创建/更新通知渠道（删除后重建以应用新设置） */
async function syncAndroidChannel(prefs: PushPreferences): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    const { deleteNotificationChannelAsync } = await import('expo-notifications');
    await deleteNotificationChannelAsync('default');
  } catch {
    // 渠道可能不存在
  }
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: '默认通知',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: prefs.vibration,
      vibrationPattern: prefs.vibration ? [0, 250, 250, 250] : [],
      enableLights: true,
      lightColor: '#07c160',
      sound: prefs.sound ? undefined : null,
    });
  } catch {
    // 忽略
  }
}

/** 用户修改推送偏好后调用，使 Android 渠道与偏好同步 */
export async function syncNotificationChannelFromPreferences(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const prefs = await getPushPreferences();
  await syncAndroidChannel(prefs);
}

/** 从扩展数据中解析并跳转审批详情 */
function navigateToApprovalFromExtras(extras: Record<string, unknown> | undefined) {
  const processInstanceId = extras?.processInstanceId as string | undefined;
  const taskId = extras?.taskId as string | undefined;
  if (processInstanceId) {
    router.push({
      pathname: '/approval/[id]',
      params: { id: processInstanceId, ...(taskId && { taskId }) },
    });
  }
}

/** 从扩展数据中解析并跳转会议详情 */
function navigateToMeetingFromExtras(extras: Record<string, unknown> | undefined) {
  const meetingId = extras?.meetingId as string | number | undefined;
  if (meetingId != null && Number(meetingId) > 0) {
    router.push({
      pathname: '/meeting/online-detail',
      params: { id: String(meetingId) },
    });
  }
}

/** 从扩展数据中解析并跳转 IM 聊天室（RC Push Gateway 推送点击） */
function navigateToImRoomFromExtras(extras: Record<string, unknown> | undefined) {
  const rid = extras?.rid as string | undefined;
  const name = (extras?.name as string) || '会话';
  const roomType = (extras?.type as string) || 'd';
  if (rid) {
    router.push({
      pathname: '/im/room/[roomId]',
      params: { roomId: rid, roomType, name },
    });
  }
}

/** 判断通知数据是否来自 Rocket.Chat Push Gateway */
function isRcPushData(data: Record<string, unknown> | undefined): boolean {
  return !!(data && (data.ejson || data.rid));
}

/** 从官方库 event 中取出 extras（兼容多种字段名） */
function getExtrasFromEvent(event: unknown): Record<string, unknown> | undefined {
  if (!event || typeof event !== 'object') return undefined;
  const o = event as Record<string, unknown>;
  const extras = (o.extras ?? o.customMap ?? o.data) as Record<string, unknown> | undefined;
  if (extras && typeof extras === 'object') return extras;
  // 若整个 event 即自定义数据
  if (o.processInstanceId || o.rid || o.ejson) return o;
  return undefined;
}

/**
 * 请求推送权限并获取 Token，登录状态下按平台上报给 yudao 后端（审批/站内信推送）。
 * - iOS：Expo 通知 + getExpoPushTokenAsync
 * - Android：先请求通知权限，再初始化阿里云官方 SDK（initPush）并 getDeviceId 上报
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';

  if (platform === 'ios') {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;
    let token: string | null = null;
    try {
      const tokenRes = await Notifications.getExpoPushTokenAsync();
      token = tokenRes?.data ?? null;
    } catch {
      // 开发环境或未配置 projectId 时可能失败
    }
    if (token && isLoggedIn()) {
      try {
        await savePushToken(token, 'ios');
      } catch {
        // 上报失败静默忽略
      }
    }
    return token;
  }

  // Android：按用户偏好创建通知渠道（含分类渠道）
  if (Platform.OS === 'android') {
    const prefs = await getPushPreferences();
    await syncAndroidChannel(prefs);
    await ensureAndroidNotificationChannels();
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;
  }

  // Android：阿里云官方库 aliyun-react-native-push — 需先 initPush，再 getDeviceId
  if (Platform.OS === 'android' && config.ALIYUN_PUSH_APP_KEY && config.ALIYUN_PUSH_APP_SECRET) {
    try {
      const AliyunPush = await import('aliyun-react-native-push');
      const { initPush, getDeviceId, kAliyunPushSuccessCode } = AliyunPush;
      const result = await initPush(config.ALIYUN_PUSH_APP_KEY, config.ALIYUN_PUSH_APP_SECRET);
      if (result.code !== kAliyunPushSuccessCode) return null;
      aliyunPushInited = true;
      const deviceId = await getDeviceId();
      if (deviceId && isLoggedIn()) {
        try {
          await savePushToken(deviceId, 'android');
        } catch {
          // 上报失败静默忽略
        }
      }
      return deviceId ?? null;
    } catch {
      // 未安装或原生未配置时跳过
      return null;
    }
  }

  return null;
}

/**
 * 监听「点击通知」：
 * - iOS：Expo 通知
 * - Android：阿里云官方库 addNotificationOpenedCallback（含冷启动）
 */
export function addNotificationResponseListener(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, unknown> | undefined;
    if (isRcPushData(data)) {
      let extras = data;
      if (data?.ejson && typeof data.ejson === 'string') {
        try {
          extras = { ...data, ...JSON.parse(data.ejson as string) };
        } catch {
          // ignore
        }
      }
      navigateToImRoomFromExtras(extras);
    } else if (data?.meetingId != null) {
      navigateToMeetingFromExtras(data);
    } else {
      navigateToApprovalFromExtras(data);
    }
  });
  return () => sub.remove();
}

let aliyunPushInited = false;

/** Android：确保阿里云推送已初始化（用于冷启动时能收到点击回调） */
async function ensureAliyunPushInit(): Promise<void> {
  if (Platform.OS !== 'android' || aliyunPushInited) return;
  if (!config.ALIYUN_PUSH_APP_KEY || !config.ALIYUN_PUSH_APP_SECRET) return;
  try {
    const AliyunPush = await import('aliyun-react-native-push');
    const { initPush, kAliyunPushSuccessCode } = AliyunPush;
    const result = await initPush(config.ALIYUN_PUSH_APP_KEY, config.ALIYUN_PUSH_APP_SECRET);
    if (result.code === kAliyunPushSuccessCode) aliyunPushInited = true;
  } catch {
    // ignore
  }
}

/** Android 阿里云官方库：通知被点击（含冷启动），使用 addNotificationOpenedCallback */
export function addAliyunNotificationOpenListener(): () => void {
  if (Platform.OS !== 'android') return () => {};

  let removed = false;
  ensureAliyunPushInit();
  try {
    const AliyunPush = require('aliyun-react-native-push');
    const { addNotificationOpenedCallback, removePushCallback } = AliyunPush;

    addNotificationOpenedCallback((event: unknown) => {
      if (removed) return;
      const extras = getExtrasFromEvent(event);
      if (!extras) return;
      if (isRcPushData(extras)) {
        let resolved = extras;
        if (extras.ejson && typeof extras.ejson === 'string') {
          try {
            resolved = { ...extras, ...JSON.parse(extras.ejson as string) };
          } catch {
            // ignore
          }
        }
        navigateToImRoomFromExtras(resolved);
      } else if (extras.meetingId != null) {
        navigateToMeetingFromExtras(extras);
      } else {
        navigateToApprovalFromExtras(extras);
      }
    });

    return () => {
      removed = true;
      removePushCallback?.();
    };
  } catch {
    return () => {};
  }
}
