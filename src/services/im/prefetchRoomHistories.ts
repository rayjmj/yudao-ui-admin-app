/**
 * 聊天室历史预取（主流 IM 方案：进入消息 tab 时全量预取并缓存，点开即显）
 */
import { getRoomHistory } from './rocketChat';
import {
  getRoomMessagesMemory,
  setRoomMessagesMemory,
  setCachedRoomMessages,
} from './imCache';
import type { RcSubscription } from './rocketChat';

const PREFETCH_DELAY_MS = 80;
const TOP_PRIORITY_COUNT = 8; // 顶部 8 个会话优先
const TOP_CONCURRENT = 2; // 限制并发，避免后端/RC 429 限流
const REST_CONCURRENT = 1; // 其余串行，温和请求

const inFlight = new Set<string>();

function roomKey(rid: string, roomType: string): string {
  return `${rid}_${roomType}`;
}

/** 是否正在预取该房间（聊天页可据此等待，避免重复请求） */
export function isPrefetchInFlight(roomId: string, roomType: string): boolean {
  return inFlight.has(roomKey(roomId, roomType));
}

/** 预取指定房间的历史消息，写入内存+AsyncStorage */
async function prefetchOne(room: RcSubscription): Promise<void> {
  const rid = room.rid;
  const roomType = room.t || 'd';
  if (!rid || rid.startsWith('new:')) return;
  if (getRoomMessagesMemory(rid, roomType)?.length) return;
  const key = roomKey(rid, roomType);
  if (inFlight.has(key)) return;
  inFlight.add(key);

  try {
    const list = await getRoomHistory(rid, roomType, 50);
    if (list.length > 0) {
      setRoomMessagesMemory(rid, roomType, list);
      setCachedRoomMessages(rid, roomType, list);
    }
  } catch {
    // 静默失败
  } finally {
    inFlight.delete(key);
  }
}

/** 并发受限的队列：最多 N 个同时执行 */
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

/**
 * 进入消息 tab 时调用：全量预取，顶部优先
 * 顶部 8 个用 2 并发抢先完成，其余后台慢跑，减少反复 loading
 */
export function prefetchRoomHistories(rooms: RcSubscription[]): void {
  const all = rooms
    .filter((r) => r.rid && !r.rid.startsWith('new:'))
    .filter((r) => !getRoomMessagesMemory(r.rid!, r.t || 'd')?.length);

  if (all.length === 0) return;

  // Clear previous timers to prevent leaks on rapid re-calls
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

/** 单房间预取：可视区进入时调用，用于懒加载预取（列表下方会话滚动进入时立即预取） */
export function prefetchRoomHistoryLazy(room: RcSubscription): void {
  const rid = room.rid;
  const roomType = room.t || 'd';
  if (!rid || rid.startsWith('new:')) return;
  if (getRoomMessagesMemory(rid, roomType)?.length) return;
  if (inFlight.has(roomKey(rid, roomType))) return;
  prefetchOne(room); // 立即预取，不再延迟
}
