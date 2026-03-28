/**
 * 增量同步服务
 *
 * 基于 lastSyncTs 的增量消息拉取策略：
 * - 首次拉取：全量 50 条，记录 lastSyncTs
 * - 后续拉取：仅拉取 lastSyncTs 之后的新消息
 * - 拉取成功后更新 lastSyncTs 为当前时间
 * - 与 LocalDb 去重后合并写入
 */
import { DeviceEventEmitter } from 'react-native';
import { getRoomHistory } from './rocketChat';
import {
  getRoomMessagesMemory,
  setRoomMessagesMemory,
  setCachedRoomMessages,
  getCachedLastMsg,
  setCachedLastMsg,
} from './imCache';
import { localDb, messageToDbRow, dbRowToMessage } from '../localDb';
import type { DbConversation } from '../localDb';
import type { RcMessage } from './rocketChat';
import { getAllDeletedMsgMap } from '@/src/utils/imDeletedMessages';

const SYNC_KEY_PREFIX = 'room_sync_ts:';
const CONVERSATIONS_SYNC_KEY = 'conversations_sync_ts';
const INCREMENTAL_BATCH = 100;
const MIN_SYNC_INTERVAL_MS = 15_000;

let _dbReady = false;
let _dbInitPromise: Promise<void> | null = null;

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

/**
 * 获取某个房间的上次同步时间戳
 */
export async function getRoomSyncTs(rid: string): Promise<string | null> {
  try {
    await ensureDb();
    return localDb.getSyncMeta(SYNC_KEY_PREFIX + rid);
  } catch {
    return null;
  }
}

/**
 * 设置某个房间的同步时间戳
 */
export async function setRoomSyncTs(rid: string, ts: string): Promise<void> {
  try {
    await ensureDb();
    await localDb.setSyncMeta(SYNC_KEY_PREFIX + rid, ts);
  } catch { /* ignore */ }
}

/**
 * 获取全局会话列表同步时间戳
 */
export async function getConversationsSyncTs(): Promise<string | null> {
  try {
    await ensureDb();
    return localDb.getSyncMeta(CONVERSATIONS_SYNC_KEY);
  } catch {
    return null;
  }
}

/**
 * 设置全局会话列表同步时间戳
 */
export async function setConversationsSyncTs(ts: string): Promise<void> {
  try {
    await ensureDb();
    await localDb.setSyncMeta(CONVERSATIONS_SYNC_KEY, ts);
  } catch { /* ignore */ }
}

/**
 * 增量同步单个房间的消息。
 *
 * 策略：
 *  1. 读取 lastSyncTs
 *  2. 若有 lastSyncTs 且距上次同步不超过 minInterval，跳过
 *  3. 若有 lastSyncTs，用 oldest 参数拉取增量
 *  4. 若无 lastSyncTs（首次），全量拉取 50 条
 *  5. 合并到 LocalDb 和内存缓存
 *  6. 更新 lastSyncTs
 *
 * @returns 拉取到的新消息（增量部分）
 */
export async function syncRoomMessages(
  rid: string,
  roomType: string,
  opts?: { force?: boolean; count?: number }
): Promise<RcMessage[]> {
  const force = opts?.force ?? false;
  const count = opts?.count ?? INCREMENTAL_BATCH;

  try {
    await ensureDb();
  } catch {
    return fullFetch(rid, roomType, count);
  }

  const lastSyncTs = await getRoomSyncTs(rid);

  if (lastSyncTs && !force) {
    const elapsed = Date.now() - new Date(lastSyncTs).getTime();
    if (elapsed < MIN_SYNC_INTERVAL_MS) return [];
  }

  if (lastSyncTs) {
    return incrementalFetch(rid, roomType, lastSyncTs, count);
  }
  return fullFetch(rid, roomType, count);
}

async function fullFetch(
  rid: string,
  roomType: string,
  count: number
): Promise<RcMessage[]> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const list = await getRoomHistory(rid, roomType, count);
      if (list.length > 0) {
        setRoomMessagesMemory(rid, roomType, list);
        setCachedRoomMessages(rid, roomType, list);
        await setRoomSyncTs(rid, new Date().toISOString());
      }
      return list;
    } catch (e) {
      lastError = e;
      if (attempt < 1) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (__DEV__) console.warn('[syncService] fullFetch failed after retries:', lastError);
  return [];
}

async function incrementalFetch(
  rid: string,
  roomType: string,
  lastSyncTs: string,
  count: number
): Promise<RcMessage[]> {
  let newMsgs: RcMessage[];
  try {
    newMsgs = await getRoomHistory(rid, roomType, count, undefined, lastSyncTs);
  } catch {
    // 重试一次
    try {
      await new Promise((r) => setTimeout(r, 1000));
      newMsgs = await getRoomHistory(rid, roomType, count, undefined, lastSyncTs);
    } catch (e2) {
      if (__DEV__) console.warn('[syncService] incrementalFetch failed after retry:', e2);
      return [];
    }
  }

  if (newMsgs.length > 0) {
    try {
      await ensureDb();
      const rows = newMsgs.map((m) => messageToDbRow(rid, m));
      await localDb.upsertMessages(rows);
    } catch { /* ignore */ }

    const mem = getRoomMessagesMemory(rid, roomType);
    if (mem) {
      const existingIds = new Set(mem.map((m) => m._id));
      const existingKeys = new Set(mem.map((m) => `${m.ts}_${m.msg}`));
      const fresh = newMsgs.filter((m) => {
        if (existingIds.has(m._id)) return false;
        const key = `${m.ts}_${m.msg}`;
        return !existingKeys.has(key);
      });
      if (fresh.length > 0) {
        const merged = [...fresh, ...mem].sort(
          (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
        );
        setRoomMessagesMemory(rid, roomType, merged);
      }
    } else {
      setRoomMessagesMemory(rid, roomType, newMsgs);
    }
  }

  await setRoomSyncTs(rid, new Date().toISOString());
  return newMsgs;
}

/**
 * 从 LocalDb 预热内存缓存：启动时调用。
 * 加载最近 N 个有消息的房间，每个房间最新 50 条。
 * 完成后将最新预览持久化到 cachedLastMsg 并发送事件通知 useMessageList。
 */
export async function warmupMemoryCache(topN = 30): Promise<void> {
  try {
    await ensureDb();
    const conversations = await localDb.getConversations(topN);
    const loadPromises = conversations.map(async (conv) => {
      const mem = getRoomMessagesMemory(conv.rid, conv.type);
      if (mem?.length) return;
      try {
        const rows = await localDb.getMessages(conv.rid, 50);
        if (rows.length > 0) {
          setRoomMessagesMemory(conv.rid, conv.type, rows.map(dbRowToMessage));
        }
      } catch { /* ignore */ }
    });
    await Promise.all(loadPromises);

    await refreshCachedLastMsgFromMemory(conversations);
    DeviceEventEmitter.emit('MemoryCacheWarmedUp');
  } catch { /* ignore */ }
}

/**
 * 从预热后的内存缓存构建最新预览，合并到 cachedLastMsg。
 * 只有内存数据更新时才覆盖，避免丢失已有替代预览。
 */
async function refreshCachedLastMsgFromMemory(
  conversations: DbConversation[]
): Promise<void> {
  try {
    const existing = (await getCachedLastMsg()) ?? {};
    const deletedMap = await getAllDeletedMsgMap();
    const updates: Record<string, { msg: string; ts?: string }> = {};

    for (const conv of conversations) {
      const mem = getRoomMessagesMemory(conv.rid, conv.type);
      if (!mem?.length) continue;

      const deletedSet = deletedMap[conv.rid];
      let chosen: RcMessage | undefined;
      for (const m of mem) {
        if (m._id && deletedSet?.has(m._id)) continue;
        chosen = m;
        break;
      }
      if (!chosen) continue;

      const ts = chosen.ts;
      const existingEntry = existing[conv.rid];

      const hasDeleted = deletedSet && deletedSet.size > 0;
      if (!hasDeleted && existingEntry?.ts && ts) {
        const memTs = new Date(ts).getTime();
        const existTs = new Date(existingEntry.ts).getTime();
        if (existTs >= memTs && existingEntry.msg) continue;
      }

      let text = (chosen.msg ?? '').trim();
      if (!text && chosen.attachments?.length) {
        text = '[attachment]';
      }
      if (text) {
        updates[conv.rid] = { msg: text, ts };
      }
    }

    if (Object.keys(updates).length > 0) {
      await setCachedLastMsg({ ...existing, ...updates });
    }
  } catch { /* ignore */ }
}

/**
 * 重连后补偿拉取：对指定房间强制增量同步（跳过防抖）
 */
export async function syncRoomOnReconnect(rid: string): Promise<void> {
  try {
    await ensureDb();
    const lastSyncTs = await getRoomSyncTs(rid);
    if (!lastSyncTs) return;
    // 查找房间类型：优先从内存缓存推断，默认 'd'
    const roomType = _getRoomTypeFromMemory(rid) ?? 'd';
    await incrementalFetchExposed(rid, roomType, lastSyncTs, INCREMENTAL_BATCH);
  } catch {
    // ignore
  }
}

function _getRoomTypeFromMemory(rid: string): string | null {
  for (const t of ['d', 'c', 'p']) {
    if (getRoomMessagesMemory(rid, t)) return t;
  }
  return null;
}

/** 暴露 incrementalFetch 供重连补偿使用 */
async function incrementalFetchExposed(
  rid: string,
  roomType: string,
  lastSyncTs: string,
  count: number
): Promise<RcMessage[]> {
  return incrementalFetch(rid, roomType, lastSyncTs, count);
}

/**
 * 监听 WebSocket 重连事件，自动补偿拉取消息
 */
let _reconnectListenerRegistered = false;
export function registerReconnectListener(): void {
  if (_reconnectListenerRegistered) return;
  _reconnectListenerRegistered = true;
  DeviceEventEmitter.addListener('RcRoomReconnected', (roomId: string) => {
    syncRoomOnReconnect(roomId).catch(() => {});
  });
}
