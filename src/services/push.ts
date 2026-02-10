/**
 * App 推送：上报推送 Token 给后端（iOS=Expo Token，Android=阿里云 DeviceId）
 */
import { Platform } from 'react-native';
import { put } from './api';

const PUSH_TOKEN_PATH = '/system/push-token/save';

/** 与后端约定：ios | android */
export type PushPlatform = 'ios' | 'android';

export function getPushPlatform(): PushPlatform {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

/**
 * 上报当前用户的推送 Token（登录后调用）
 * @param token iOS 为 Expo Push Token，Android 为阿里云 DeviceId
 * @param platform 不传则按当前系统自动：ios / android
 */
export async function savePushToken(
  token: string,
  platform?: PushPlatform
): Promise<void> {
  const p = platform ?? getPushPlatform();
  await put(
    `${PUSH_TOKEN_PATH}?token=${encodeURIComponent(token)}&platform=${encodeURIComponent(p)}`
  );
}
