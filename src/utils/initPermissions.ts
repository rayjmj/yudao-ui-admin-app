/**
 * App 初始化时的三项授权：推送通知、位置、使用无线数据
 * 按顺序依次弹出，其他权限（相机、相册、麦克风等）在各自模块打开时再请求
 */
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { config } from '@/src/config';

const isHarmony = (Platform as { OS: string }).OS === 'harmony';

async function registerForPush(): Promise<string | null> {
  if (isHarmony) {
    const { registerForPushNotificationsAsync } = await import('./notificationSetup.harmony');
    return registerForPushNotificationsAsync();
  }
  const { registerForPushNotificationsAsync } = await import('./notificationSetup');
  return registerForPushNotificationsAsync();
}

/** 触发网络访问，以唤起 iOS 国行「是否允许使用无线局域网与蜂窝数据」系统弹窗（需在 App 内尽早调用） */
export async function triggerNetworkPermissionPrompt(): Promise<void> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    await fetch(config.API_BASE_URL, {
      method: 'HEAD',
      signal: controller.signal,
    }).catch(() => {
      // 401、404、网络错误等均忽略，仅需触发网络访问
    });
    clearTimeout(timeout);
  } catch {
    // 忽略，仅用于触发系统弹窗
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** 通知弹窗关闭后再请求位置，间隔拉长以便 iOS 能弹出位置弹窗（否则易被抑制只出一个） */
const DELAY_AFTER_NOTIFICATION_MS = 2500;
const DELAY_AFTER_LOCATION_MS = 1000;

/**
 * App 初始化时依次请求三项授权：
 * 1. 推送通知
 * 2. 位置（延时长一点，等通知弹窗完全关闭再请求）
 * 3. 使用无线数据（网络弹窗在 _layout mount 时已提前触发一次，这里再触发一次以防首次未弹）
 */
export async function requestInitPermissions(): Promise<void> {
  try {
    await registerForPush();
  } catch {
    // 忽略
  }
  await delay(DELAY_AFTER_NOTIFICATION_MS);

  try {
    await Location.requestForegroundPermissionsAsync();
  } catch {
    // 忽略
  }
  await delay(DELAY_AFTER_LOCATION_MS);

  try {
    await triggerNetworkPermissionPrompt();
  } catch {
    // 忽略
  }
}
