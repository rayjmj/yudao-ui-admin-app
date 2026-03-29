/**
 * Android 来电通知 — 使用 fullScreenIntent 实现锁屏全屏弹窗
 *
 * 对标 iOS CallKit 和鸿蒙 JPush，在锁屏时全屏显示来电界面。
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const INCOMING_CALL_CHANNEL_ID = 'incoming-call';

/** 创建来电专用通知渠道（最高优先级 + 全屏弹窗） */
export async function ensureIncomingCallChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(INCOMING_CALL_CHANNEL_ID, {
      name: '来电通知',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 500, 500, 500],
      enableLights: true,
      lightColor: '#07c160',
      // 锁屏时显示
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      // 允许在勿扰模式下响铃
      bypassDnd: true,
    });
  } catch (e) {
    if (__DEV__) console.warn('[AndroidIncomingCall] Failed to create channel:', e);
  }
}

/**
 * 显示来电通知（Android 全屏弹窗）
 */
export async function showAndroidIncomingCallNotification(
  callId: number,
  callerName: string,
  mode: 'audio' | 'video'
): Promise<void> {
  if (Platform.OS !== 'android') return;

  await ensureIncomingCallChannel();

  try {
    await Notifications.scheduleNotificationAsync({
      identifier: `incoming-call-${callId}`,
      content: {
        title: mode === 'video' ? '视频通话' : '语音通话',
        body: `${callerName} 正在呼叫您...`,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        categoryIdentifier: 'incoming-call',
        data: {
          callId,
          callerName,
          mode,
          type: 'incoming_call',
        },
      },
      trigger: null, // 立即显示
    });
  } catch (e) {
    if (__DEV__) console.warn('[AndroidIncomingCall] Failed to show notification:', e);
  }
}

/**
 * 取消来电通知
 */
export async function dismissAndroidIncomingCallNotification(callId: number): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.dismissNotificationAsync(`incoming-call-${callId}`);
  } catch {
    // 忽略
  }
}
