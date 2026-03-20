import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 本地"已删除消息"记录：
 * - key = roomId
 * - value = msgId 数组
 * 删除时只更新本地与内存，不调用后端删除接口
 */
const IM_DELETED_MSG_KEY = 'im_deleted_msgs';

type DeletedMsgMap = Record<string, string[]>;

/** 与 AsyncStorage 同步的内存快照，供首屏同步过滤（避免等 AsyncStorage 才去掉已删消息 → 闪一下） */
const syncDeletedByRoom = new Map<string, Set<string>>();

/** 是否至少从存储加载过一次完整映射（或本地删除已写入过快照） */
let deletedMsgCachePrimed = false;

function applyMapToSyncCache(map: DeletedMsgMap): void {
  syncDeletedByRoom.clear();
  for (const [roomId, list] of Object.entries(map)) {
    if (!roomId || !Array.isArray(list)) continue;
    const s = new Set(list.filter((id) => typeof id === 'string' && id));
    if (s.size > 0) syncDeletedByRoom.set(roomId, s);
  }
}

/** 供聊天页首屏使用：在缓存已 primed 时可同步拿到本房间已删 id */
export function getDeletedMsgIdsSync(roomId: string): Set<string> {
  if (!roomId) return new Set();
  const s = syncDeletedByRoom.get(roomId);
  return s ? new Set(s) : new Set();
}

/** 是否已从存储同步过（未同步前不要用内存快照判断「没有已删消息」） */
export function isDeletedMsgCachePrimed(): boolean {
  return deletedMsgCachePrimed;
}

async function getRawMap(): Promise<DeletedMsgMap> {
  try {
    const raw = await AsyncStorage.getItem(IM_DELETED_MSG_KEY);
    if (!raw) {
      applyMapToSyncCache({});
      deletedMsgCachePrimed = true;
      return {};
    }
    const obj = JSON.parse(raw) as unknown;
    if (!obj || typeof obj !== 'object') {
      applyMapToSyncCache({});
      deletedMsgCachePrimed = true;
      return {};
    }
    const map: DeletedMsgMap = {};
    for (const [roomId, list] of Object.entries(obj as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        map[roomId] = list.filter((id) => typeof id === 'string');
      }
    }
    applyMapToSyncCache(map);
    deletedMsgCachePrimed = true;
    return map;
  } catch {
    applyMapToSyncCache({});
    deletedMsgCachePrimed = true;
    return {};
  }
}

/**
 * 获取所有会话的已删除消息 ID 映射。
 *
 * - key = roomId
 * - value = Set<msgId>
 */
export async function getAllDeletedMsgMap(): Promise<Record<string, Set<string>>> {
  const map = await getRawMap();
  const out: Record<string, Set<string>> = {};
  for (const [roomId, list] of Object.entries(map)) {
    if (!roomId || !Array.isArray(list) || list.length === 0) continue;
    out[roomId] = new Set(list.filter((id) => typeof id === 'string' && id));
  }
  return out;
}

export async function getDeletedMsgIds(roomId: string): Promise<Set<string>> {
  if (!roomId) return new Set();
  const map = await getRawMap();
  const list = map[roomId] ?? [];
  return new Set(list);
}

export async function addDeletedMsgIds(roomId: string, msgIds: string[]): Promise<void> {
  if (!roomId || msgIds.length === 0) return;
  const map = await getRawMap();
  const set = new Set(map[roomId] ?? []);
  for (const id of msgIds) {
    if (id) set.add(id);
  }
  map[roomId] = Array.from(set);
  applyMapToSyncCache(map);
  deletedMsgCachePrimed = true;
  try {
    await AsyncStorage.setItem(IM_DELETED_MSG_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function clearDeletedMsgIds(roomId: string): Promise<void> {
  if (!roomId) return;
  const map = await getRawMap();
  if (!(roomId in map)) return;
  delete map[roomId];
  applyMapToSyncCache(map);
  deletedMsgCachePrimed = true;
  try {
    await AsyncStorage.setItem(IM_DELETED_MSG_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function clearAllDeletedMsgs(): Promise<void> {
  try {
    syncDeletedByRoom.clear();
    deletedMsgCachePrimed = true;
    await AsyncStorage.removeItem(IM_DELETED_MSG_KEY);
  } catch {
    // ignore
  }
}
