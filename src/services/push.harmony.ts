/**
 * 鸿蒙端推送：与 push.ts 同接口，可对接华为/极光推送；当前为占位实现。
 * 使用方式：在调用方根据 Platform.OS === 'harmony' 引用本模块，或统一在 push.ts 中做分支。
 */
import { put } from './api';

const PUSH_TOKEN_PATH = '/system/push-token/save';

export type PushPlatform = 'ios' | 'android' | 'harmony';

export function getPushPlatform(): PushPlatform {
  return 'harmony';
}

export async function savePushToken(
  token: string,
  platform?: PushPlatform
): Promise<void> {
  const p = platform ?? 'harmony';
  await put(
    `${PUSH_TOKEN_PATH}?token=${encodeURIComponent(token)}&platform=${encodeURIComponent(p)}`
  );
}
