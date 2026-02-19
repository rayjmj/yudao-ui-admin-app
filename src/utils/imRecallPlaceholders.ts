/**
 * 撤回消息占位本地持久化：贴近微信体验
 * - 聊天室：撤回后占位写入本地，进房时与历史消息合并
 * - 三分钟内显示「重新编辑」，超时后仅显示「你撤回了一条消息」
 * - 与服务端同步，换设备显示一致
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getRecallPlaceholdersFromServer,
  setRecallPlaceholdersOnServer,
} from '@/src/services/im/rocketChat';

const IM_RECALL_PLACEHOLDERS_KEY = 'im_recall_placeholders';

export interface RecallPlaceholder {
  _id: string;
  t: 'recalled';
  msg: string;
  ts: string;
  recalledAt: string;
  u?: { _id?: string; username?: string; name?: string };
}

type RoomPlaceholders = RecallPlaceholder[];

function parsePlaceholdersMap(raw: string | null): Record<string, RoomPlaceholders> {
  if (!raw || !raw.trim()) return {};
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return {};
    const result: Record<string, RoomPlaceholders> = {};
    for (const [roomId, arr] of Object.entries(obj)) {
      if (Array.isArray(arr)) {
        const valid = arr.filter(
          (x): x is RecallPlaceholder =>
            x && typeof x === 'object' && x._id && x.t === 'recalled' && x.recalledAt
        );
        if (valid.length > 0) result[roomId] = valid;
      }
    }
    return result;
  } catch {
    return {};
  }
}

async function getAll(): Promise<Record<string, RoomPlaceholders>> {
  try {
    const serverJson = await getRecallPlaceholdersFromServer();
    if (typeof serverJson === 'string' && serverJson.trim()) {
      const map = parsePlaceholdersMap(serverJson);
      await AsyncStorage.setItem(IM_RECALL_PLACEHOLDERS_KEY, JSON.stringify(map));
      return map;
    }
  } catch {
    // ignore, fallback to local
  }
  try {
    const raw = await AsyncStorage.getItem(IM_RECALL_PLACEHOLDERS_KEY);
    return parsePlaceholdersMap(raw);
  } catch {
    return {};
  }
}

async function setAll(map: Record<string, RoomPlaceholders>): Promise<void> {
  try {
    await AsyncStorage.setItem(IM_RECALL_PLACEHOLDERS_KEY, JSON.stringify(map));
    setRecallPlaceholdersOnServer(JSON.stringify(map)).catch(() => {});
  } catch {
    // ignore
  }
}

const MAX_PLACEHOLDERS_PER_ROOM = 100;

/** 保存撤回占位到指定房间 */
export async function saveRecallPlaceholder(roomId: string, placeholder: RecallPlaceholder): Promise<void> {
  const all = await getAll();
  const list = all[roomId] ?? [];
  const filtered = list.filter((p) => p._id !== placeholder._id);
  filtered.unshift(placeholder);
  const trimmed = filtered.slice(0, MAX_PLACEHOLDERS_PER_ROOM);
  all[roomId] = trimmed;
  await setAll(all);
}

/** 获取指定房间的持久化占位列表 */
export async function getRecallPlaceholders(roomId: string): Promise<RecallPlaceholder[]> {
  const all = await getAll();
  return all[roomId] ?? [];
}

/** 将占位与历史消息合并（按 ts 降序，与 getRoomHistory 返回顺序一致） */
export function mergePlaceholdersWithHistory<T extends { _id: string; ts: string }>(
  history: T[],
  placeholders: RecallPlaceholder[]
): (T | RecallPlaceholder)[] {
  if (placeholders.length === 0) return history;
  const historyIds = new Set(history.map((m) => m._id));
  const placeholderOrigIds = new Set(placeholders.map((p) => p._id.replace(/^recall_/, '')));
  const combined: (T | RecallPlaceholder)[] = [...history];
  for (const p of placeholders) {
    if (historyIds.has(p._id)) continue;
    const origId = p._id.replace(/^recall_/, '');
    if (historyIds.has(origId)) continue;
    combined.push(p);
  }
  combined.sort((a, b) => {
    const ta = new Date(a.ts).getTime();
    const tb = new Date(b.ts).getTime();
    return tb - ta;
  });
  return combined;
}

/** 清除指定房间的占位（可选：清理过期或全部） */
export async function clearRecallPlaceholders(
  roomId: string,
  options?: { olderThanMs?: number }
): Promise<void> {
  const all = await getAll();
  let list = all[roomId] ?? [];
  if (options?.olderThanMs) {
    const cutoff = Date.now() - options.olderThanMs;
    list = list.filter((p) => new Date(p.recalledAt).getTime() > cutoff);
  } else {
    list = [];
  }
  if (list.length === 0) delete all[roomId];
  else all[roomId] = list;
  await setAll(all);
}

/** 清除所有撤回占位（登出时仅清本地，服务端保留以便换设备一致） */
export async function clearAllRecallPlaceholders(): Promise<void> {
  try {
    await AsyncStorage.removeItem(IM_RECALL_PLACEHOLDERS_KEY);
  } catch {
    // ignore
  }
}
