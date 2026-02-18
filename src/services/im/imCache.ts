/**
 * IM 消息列表本地缓存（微信风格：缓存优先、静默刷新）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RcSubscription } from './rocketChat';

const IM_CACHE_PREFIX = 'im_cache_';
const TTL_MS = 5 * 60 * 1000; // 5 分钟

interface CacheEntry<T> {
  data: T;
  ts: number;
}

async function getCached<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(IM_CACHE_PREFIX + key);
    if (!raw) return null;
    const obj = JSON.parse(raw) as CacheEntry<T>;
    if (!obj?.data || !obj?.ts) return null;
    if (Date.now() - obj.ts > TTL_MS) return null;
    return obj.data;
  } catch {
    return null;
  }
}

async function setCached<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(
      IM_CACHE_PREFIX + key,
      JSON.stringify({ data, ts: Date.now() } as CacheEntry<T>)
    );
  } catch {
    // ignore
  }
}

export async function getCachedList(): Promise<RcSubscription[] | null> {
  return getCached<RcSubscription[]>('list');
}

export async function setCachedList(list: RcSubscription[]): Promise<void> {
  await setCached('list', list);
}

export async function getCachedLastMsg(): Promise<Record<string, { msg: string; ts?: string }> | null> {
  return getCached<Record<string, { msg: string; ts?: string }>>('last_msg');
}

export async function setCachedLastMsg(map: Record<string, { msg: string; ts?: string }>): Promise<void> {
  await setCached('last_msg', map);
}

export async function getCachedGroupAvatars(): Promise<Record<string, Array<{ uri?: string; letter: string }>> | null> {
  return getCached<Record<string, Array<{ uri?: string; letter: string }>>>('group_avatars');
}

export async function setCachedGroupAvatars(
  map: Record<string, Array<{ uri?: string; letter: string }>>
): Promise<void> {
  await setCached('group_avatars', map);
}

export async function getCachedRoomSettings(): Promise<Record<string, { mute?: boolean; pin?: boolean }> | null> {
  return getCached<Record<string, { mute?: boolean; pin?: boolean }>>('room_settings');
}

export async function setCachedRoomSettings(
  map: Record<string, { mute?: boolean; pin?: boolean }>
): Promise<void> {
  await setCached('room_settings', map);
}

export async function getCachedGroupDisplayNames(): Promise<Record<string, string> | null> {
  return getCached<Record<string, string>>('group_names');
}

export async function setCachedGroupDisplayNames(map: Record<string, string>): Promise<void> {
  await setCached('group_names', map);
}

/** 清除 IM 缓存（登出时调用） */
export async function clearImCache(): Promise<void> {
  const keys = ['list', 'last_msg', 'group_avatars', 'room_settings', 'group_names'];
  await Promise.all(keys.map((k) => AsyncStorage.removeItem(IM_CACHE_PREFIX + k)));
  const { clearAllRecentSent } = await import('@/src/utils/imRecentSent');
  await clearAllRecentSent();
  const { clearSendQueue } = await import('@/src/utils/imSendQueue');
  await clearSendQueue();
  const { clearAllRecallPlaceholders } = await import('@/src/utils/imRecallPlaceholders');
  await clearAllRecallPlaceholders();
}
