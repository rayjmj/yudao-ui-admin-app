/**
 * 聊天室历史预取（增量同步版）
 *
 * 进入消息 tab 时，对每个房间执行增量同步：
 * - 若有 lastSyncTs：仅拉取 oldest > lastSyncTs 的增量
 * - 若无 lastSyncTs（首次）：全量拉取 50 条
 * - 内存缓存有数据且 lastSyncTs 新鲜（30s 内）的房间直接跳过
 */
import { getRoomHistory } from './rocketChat';
import {
  getRoomMessagesMemory,
  setRoomMessagesMemory,
  setCachedRoomMessages,
} from './imCache';
import { syncRoomMessages, getRoomSyncTs, setRoomSyncTs } from './syncService';
import type { RcSubscription } from './rocketChat';

const PREFETCH_DELAY_MS = 80;
const TOP_PRIORITY_COUNT = 8;
const TOP_CONCURRENT = 2;
const REST_CONCURRENT = 1;

const inFlight = new Set<string>();

function roomKey(rid: string, roomType: string): string {
  return `${rid}_${roomType}`;
}

export function isPrefetchInFlight(roomId: string, roomType: string): boolean {
  return inFlight.has(roomKey(roomId, roomType));
}

async function prefetchOne(room: RcSubscription): Promise<void> {
  const rid = room.rid;
  const roomType = room.t || 'd';
  if (!rid || rid.startsWith('new:')) return;
  const key = roomKey(rid, roomType);
  if (inFlight.has(key)) return;
  inFlight.add(key);

  try {
    const mem = getRoomMessagesMemory(rid, roomType);
    if (mem?.length) {
      // 有内存缓存时做增量同步（不强制，受 30s 节流限制）
      await syncRoomMessages(rid, roomType);
    } else {
      // 无内存缓存：先尝试从 LocalDb 恢复，再增量拉取
      const result = await syncRoomMessages(rid, roomType, { force: true, count: 50 });
      if (result.length === 0) {
        // syncService 内部已检查 LocalDb，若返回空则执行全量拉取
        const list = await getRoomHistory(rid, roomType, 50);
        if (list.length > 0) {
          setRoomMessagesMemory(rid, roomType, list);
          setCachedRoomMessages(rid, roomType, list);
          await setRoomSyncTs(rid, new Date().toISOString());
        }
      }
    }
  } catch {
    // 静默失败
  } finally {
    inFlight.delete(key);
  }
}

async function runWithConcurrencyLimit<T>(
  items: T[],
  maxConcurrent: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let index = 0;
  async function runNext(): Promise<void> {
    const i = index++;
    if (i >= items.length) return;
    await fn(items[i]);
    await runNext();
  }
  const workers = Array.from({ length: Math.min(maxConcurrent, items.length) }, () => runNext());
  await Promise.all(workers);
}

let prefetchTimerOuter: ReturnType<typeof setTimeout> | null = null;
let prefetchTimerInner: ReturnType<typeof setTimeout> | null = null;

export function prefetchRoomHistories(rooms: RcSubscription[]): void {
  const all = rooms
    .filter((r) => r.rid && !r.rid.startsWith('new:'));

  if (all.length === 0) return;

  if (prefetchTimerOuter) clearTimeout(prefetchTimerOuter);
  if (prefetchTimerInner) clearTimeout(prefetchTimerInner);

  prefetchTimerOuter = setTimeout(() => {
    prefetchTimerOuter = null;
    const top = all.slice(0, TOP_PRIORITY_COUNT);
    const rest = all.slice(TOP_PRIORITY_COUNT);
    runWithConcurrencyLimit(top, TOP_CONCURRENT, prefetchOne).catch(() => {});
    if (rest.length > 0) {
      prefetchTimerInner = setTimeout(() => {
        prefetchTimerInner = null;
        runWithConcurrencyLimit(rest, REST_CONCURRENT, prefetchOne).catch(() => {});
      }, 1500);
    }
  }, PREFETCH_DELAY_MS);
}

export function prefetchRoomHistoryLazy(room: RcSubscription): void {
  const rid = room.rid;
  const roomType = room.t || 'd';
  if (!rid || rid.startsWith('new:')) return;
  if (getRoomMessagesMemory(rid, roomType)?.length) return;
  if (inFlight.has(roomKey(rid, roomType))) return;
  prefetchOne(room);
}
