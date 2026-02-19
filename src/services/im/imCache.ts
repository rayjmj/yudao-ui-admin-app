/**
 * IM 消息列表本地缓存（微信风格：缓存优先、静默刷新）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RcSubscription, RcMessage } from './rocketChat';

const IM_CACHE_PREFIX = 'im_cache_';
const TTL_MS = 5 * 60 * 1000; // 5 分钟
const ROOM_MSG_TTL_MS = 30 * 60 * 1000; // 聊天室 AsyncStorage 缓存 30 分钟，进入 tab 时全量预取后持久化
const ROOM_MSG_MEMORY_TTL_MS = 30 * 60 * 1000; // 内存缓存 30 分钟
const MAX_MEMORY_ROOMS = 60; // 全量预取时可能较多，适当放宽

/** 内存缓存：同步读取，点开即显（微信风格） */
const roomMessagesMemory = new Map<string, { data: RcMessage[]; ts: number }>();
const roomAccessOrder: string[] = []; // LRU 顺序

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

function roomMemoryKey(roomId: string, roomType: string): string {
  return `${roomId}_${roomType}`;
}

/** 内存缓存：同步读取，点开即显（微信风格）。有则立即展示，无则返回 null */
export function getRoomMessagesMemory(roomId: string, roomType: string): RcMessage[] | null {
  const key = roomMemoryKey(roomId, roomType);
  const entry = roomMessagesMemory.get(key);
  if (!entry?.data?.length || Date.now() - entry.ts > ROOM_MSG_MEMORY_TTL_MS) return null;
  return entry.data;
}

/** 写入内存缓存：加载成功或从 AsyncStorage 恢复时调用 */
export function setRoomMessagesMemory(roomId: string, roomType: string, messages: RcMessage[]): void {
  const key = roomMemoryKey(roomId, roomType);
  roomMessagesMemory.set(key, { data: messages, ts: Date.now() });
  const idx = roomAccessOrder.indexOf(key);
  if (idx >= 0) roomAccessOrder.splice(idx, 1);
  roomAccessOrder.push(key);
  while (roomAccessOrder.length > MAX_MEMORY_ROOMS) {
    const oldest = roomAccessOrder.shift();
    if (oldest) roomMessagesMemory.delete(oldest);
  }
}

/** 聊天室历史消息缓存（主流 IM 方案：先展示缓存再静默刷新） */
export async function getCachedRoomMessages(
  roomId: string,
  roomType: string
): Promise<RcMessage[] | null> {
  try {
    const raw = await AsyncStorage.getItem(IM_CACHE_PREFIX + `room_${roomId}_${roomType}`);
    if (!raw) return null;
    const obj = JSON.parse(raw) as CacheEntry<RcMessage[]>;
    if (!obj?.data || !Array.isArray(obj.data) || !obj?.ts) return null;
    if (Date.now() - obj.ts > ROOM_MSG_TTL_MS) return null;
    return obj.data;
  } catch {
    return null;
  }
}

/** 过期缓存也先展示（stale-while-revalidate）：有则立即显示，避免反复 loading */
const ROOM_MSG_STALE_MAX_MS = 24 * 60 * 60 * 1000; // 24 小时内过期缓存仍可用
export async function getCachedRoomMessagesAllowStale(
  roomId: string,
  roomType: string
): Promise<RcMessage[] | null> {
  try {
    const raw = await AsyncStorage.getItem(IM_CACHE_PREFIX + `room_${roomId}_${roomType}`);
    if (!raw) return null;
    const obj = JSON.parse(raw) as CacheEntry<RcMessage[]>;
    if (!obj?.data || !Array.isArray(obj.data) || !obj?.ts) return null;
    if (Date.now() - obj.ts > ROOM_MSG_STALE_MAX_MS) return null;
    return obj.data;
  } catch {
    return null;
  }
}

export async function setCachedRoomMessages(
  roomId: string,
  roomType: string,
  messages: RcMessage[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      IM_CACHE_PREFIX + `room_${roomId}_${roomType}`,
      JSON.stringify({ data: messages, ts: Date.now() })
    );
  } catch {
    // ignore
  }
}

/** 清除 IM 缓存（登出时调用） */
export async function clearImCache(): Promise<void> {
  roomMessagesMemory.clear();
  roomAccessOrder.length = 0;
  const keys = ['list', 'last_msg', 'group_avatars', 'room_settings', 'group_names'];
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const roomKeys = allKeys.filter((k) => k.startsWith(IM_CACHE_PREFIX + 'room_'));
    await Promise.all([...keys.map((k) => AsyncStorage.removeItem(IM_CACHE_PREFIX + k)), ...roomKeys.map((k) => AsyncStorage.removeItem(k))]);
  } catch {
    await Promise.all(keys.map((k) => AsyncStorage.removeItem(IM_CACHE_PREFIX + k)));
  }
  const { clearAllRecentSent } = await import('@/src/utils/imRecentSent');
  await clearAllRecentSent();
  const { clearSendQueue } = await import('@/src/utils/imSendQueue');
  await clearSendQueue();
  const { clearAllRecallPlaceholders } = await import('@/src/utils/imRecallPlaceholders');
  await clearAllRecallPlaceholders();
  try {
    await AsyncStorage.removeItem('im_drafts');
  } catch {
    // ignore
  }
}
