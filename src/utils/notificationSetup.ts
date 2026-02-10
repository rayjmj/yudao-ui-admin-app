/**
 * 推送通知：权限请求、Token 上报、点击通知跳转审批
 * iOS：Expo Push；Android：阿里云移动推送（需配置原生并真机测试，模拟器不支持）
 */
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { savePushToken } from '@/src/services/push';
import { isLoggedIn } from '@/src/store/auth';

// 前台是否显示横幅（可选）
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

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

/**
 * 请求推送权限并获取 Token，登录状态下按平台上报：
 * - iOS：Expo Push Token
 * - Android：阿里云 DeviceId（需接入 react-native-aliyun-push 并在原生配置 AppKey）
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

  // Android：阿里云移动推送，取 DeviceId 上报
  try {
    const AliyunPush = require('react-native-aliyun-push').default;
    const deviceId = await AliyunPush.getDeviceId();
    if (deviceId && isLoggedIn()) {
      try {
        await savePushToken(deviceId, 'android');
      } catch {
        // 上报失败静默忽略
      }
    }
    return deviceId ?? null;
  } catch {
    // 未安装 react-native-aliyun-push 或原生未配置时跳过，后续真机配置后再测
    return null;
  }
}

/**
 * 监听「点击通知」：若 data 中含 processInstanceId 则跳转审批详情
 * iOS：Expo 通知；Android：阿里云通知在 addAliyunNotificationOpenListener 中处理
 */
export function addNotificationResponseListener(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, string> | undefined;
    navigateToApprovalFromExtras(data);
  });
  return () => sub.remove();
}

/** Android 阿里云：通知被点击（含冷启动 getInitialMessage） */
export function addAliyunNotificationOpenListener(): () => void {
  if (Platform.OS !== 'android') return () => {};

  try {
    const AliyunPush = require('react-native-aliyun-push').default;

    // 冷启动：从通知打开 App
    AliyunPush.getInitialMessage?.().then((msg: { extras?: Record<string, unknown> } | null) => {
      if (msg?.extras) navigateToApprovalFromExtras(msg.extras);
    });

    // 后台/前台：点击通知
    const subscription = AliyunPush.addListener?.((event: { extras?: Record<string, unknown> }) => {
      if (event?.extras) navigateToApprovalFromExtras(event.extras);
    });

    return () => {
      if (typeof subscription?.remove === 'function') subscription.remove();
      AliyunPush.removeAllListeners?.();
    };
  } catch {
    return () => {};
  }
}
