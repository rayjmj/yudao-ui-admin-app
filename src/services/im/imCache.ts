/**
 * IM 消息列表本地缓存（微信风格：缓存优先、静默刷新）
 *
 * 持久化层：
 *  - 会话列表 / 房间设置等元数据 → AsyncStorage（数据量小，读取快）
 *  - 房间消息 → LocalDb（SQLite / RDB，支持按房间分页、索引查询）
 * 内存层保留不变，保证同步读取秒开。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RcSubscription, RcMessage } from './rocketChat';
import { localDb, messageToDbRow, dbRowToMessage, subscriptionToDbRow, dbRowToSubscription } from '../localDb';

const IM_CACHE_PREFIX = 'im_cache_';
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 天
const ROOM_MSG_MEMORY_TTL_MS = 2 * 60 * 60 * 1000; // 内存缓存 2 小时（有 LocalDb 兜底，可延长）
const MAX_MEMORY_ROOMS = 100; // 有 LocalDb 持久化后可缓存更多房间
const MAX_MESSAGES_PER_ROOM = 200; // 每个房间最多缓存 200 条消息

/** 内存缓存：同步读取，点开即显（微信风格） */
const roomMessagesMemory = new Map<string, { data: RcMessage[]; ts: number }>();
const roomAccessOrder: string[] = []; // LRU 顺序

let _dbReady = false;
let _dbInitPromise: Promise<void> | null = null;

/** 确保 LocalDb 初始化完成（仅执行一次） */
function ensureDb(): Promise<void> {
  if (_dbReady) return Promise.resolve();
  if (!_dbInitPromise) {
    _dbInitPromise = localDb.initDb().then(
      () => { _dbReady = true; },
      () => { _dbInitPromise = null; }
    );
  }
  return _dbInitPromise;
}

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
  // 优先从 LocalDb 读取会话列表
  try {
    await ensureDb();
    const rows = await localDb.getConversations(500);
    if (rows.length > 0) return rows.map(dbRowToSubscription);
  } catch { /* fallback to AsyncStorage */ }
  return getCached<RcSubscription[]>('list');
}

export async function setCachedList(list: RcSubscription[]): Promise<void> {
  // 双写：AsyncStorage 作为 fallback，LocalDb 为主
  await setCached('list', list);
  try {
    await ensureDb();
    const rows = list.map(subscriptionToDbRow);
    await localDb.upsertConversations(rows);
  } catch { /* ignore */ }
}

export async function getCachedLastMsg(): Promise<Record<string, { msg: string; ts?: string }> | null> {
  return getCached<Record<string, { msg: string; ts?: string }>>('last_msg');
}

export async function setCachedLastMsg(map: Record<string, { msg: string; ts?: string }>): Promise<void> {
  await setCached('last_msg', map);
}

export async function getCachedGroupAvatars(): Promise<Record<string, { uri?: string; letter: string }[]> | null> {
  return getCached<Record<string, { uri?: string; letter: string }[]>>('group_avatars');
}

export async function setCachedGroupAvatars(
  map: Record<string, { uri?: string; letter: string }[]>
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
  const limited = messages.length > MAX_MESSAGES_PER_ROOM
    ? messages.slice(0, MAX_MESSAGES_PER_ROOM)
    : messages;
  roomMessagesMemory.set(key, { data: limited, ts: Date.now() });
  const idx = roomAccessOrder.indexOf(key);
  if (idx >= 0) roomAccessOrder.splice(idx, 1);
  roomAccessOrder.push(key);
  while (roomAccessOrder.length > MAX_MEMORY_ROOMS) {
    const oldest = roomAccessOrder.shift();
    if (oldest) roomMessagesMemory.delete(oldest);
  }
}

/**
 * 从 LocalDb 读取房间消息（替代 AsyncStorage JSON）。
 * 无 TTL 限制——SQLite 数据长期有效，由同步逻辑保持最新。
 */
export async function getCachedRoomMessages(
  roomId: string,
  _roomType: string
): Promise<RcMessage[] | null> {
  try {
    await ensureDb();
    const rows = await localDb.getMessages(roomId, 50);
    if (rows.length === 0) return null;
    return rows.map(dbRowToMessage);
  } catch {
    return null;
  }
}

/**
 * stale-while-revalidate：LocalDb 始终返回本地数据（无过期概念）。
 * 保持函数签名兼容，业务层无感知切换。
 */
export async function getCachedRoomMessagesAllowStale(
  roomId: string,
  roomType: string
): Promise<RcMessage[] | null> {
  return getCachedRoomMessages(roomId, roomType);
}

/**
 * 将消息写入 LocalDb（替代 AsyncStorage JSON）。
 * 使用 upsert 保证重复消息不产生冲突。
 * 写入由 localDb 内部去抖器合并，高频场景不会产生过多事务。
 */
export async function setCachedRoomMessages(
  roomId: string,
  _roomType: string,
  messages: RcMessage[]
): Promise<void> {
  try {
    await ensureDb();
    const rows = messages
      .filter((m) => m._id && !m._id.startsWith('opt-'))
      .map((m) => messageToDbRow(roomId, m));
    await localDb.upsertMessages(rows);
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
    await ensureDb();
    await localDb.clearAll();
  } catch { /* ignore */ }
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
