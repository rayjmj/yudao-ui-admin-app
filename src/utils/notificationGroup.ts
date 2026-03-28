/**
 * 推送通知分组 / 折叠
 *
 * iOS：通过 threadId 将同一会话的通知折叠到一组
 * Android：通过独立 channel + groupKey 实现通知折叠
 *
 * 分组策略：
 *  - IM 消息：按 roomId 分组（threadId = "im:{roomId}"）
 *  - 审批通知：统一分组（threadId = "approval"）
 *  - 会议提醒：统一分组（threadId = "meeting"）
 *  - 其他通知：统一分组（threadId = "general"）
 */
import { Platform } from 'react-native';

/** 从通知 data 中解析 threadId（用于 iOS 前台通知折叠） */
export function resolveThreadId(data: Record<string, unknown> | undefined): string {
  if (!data) return 'general';

  // IM 消息（RC Push Gateway）：按 roomId 分组
  if (data.ejson || data.rid) {
    let rid = data.rid as string | undefined;
    if (!rid && data.ejson) {
      try {
        const parsed = typeof data.ejson === 'string' ? JSON.parse(data.ejson) : data.ejson;
        rid = (parsed as Record<string, unknown>)?.rid as string | undefined;
      } catch { /* ignore */ }
    }
    return rid ? `im:${rid}` : 'im:unknown';
  }

  // 会议提醒
  if (data.meetingId != null) return 'meeting';

  // 审批通知
  if (data.processInstanceId || data.taskId) return 'approval';

  return 'general';
}

/** Android 通知渠道 ID：根据通知类型返回对应 channel */
export function resolveAndroidChannelId(data: Record<string, unknown> | undefined): string {
  if (!data) return 'default';

  if (data.ejson || data.rid) return 'im_messages';
  if (data.meetingId != null) return 'meeting';
  if (data.processInstanceId || data.taskId) return 'approval';

  return 'default';
}

/** 确保 Android 所有分类渠道已创建 */
export async function ensureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Notifications = require('expo-notifications') as any;

    // IM 消息渠道（高优先级）
    await Notifications.setNotificationChannelAsync('im_messages', {
      name: '即时消息',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
      enableLights: true,
      lightColor: '#07c160',
      sound: undefined, // 默认声音
    }).catch(() => {});

    // 审批通知渠道
    await Notifications.setNotificationChannelAsync('approval', {
      name: '审批通知',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
      enableLights: true,
      lightColor: '#4080ff',
    }).catch(() => {});

    // 会议提醒渠道
    await Notifications.setNotificationChannelAsync('meeting', {
      name: '会议提醒',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
      enableLights: true,
      lightColor: '#f59e0b',
    }).catch(() => {});
  } catch {
    // expo-notifications 不可用（鸿蒙）
  }
}
