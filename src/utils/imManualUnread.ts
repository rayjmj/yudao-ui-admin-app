/**
 * 手动标记未读的房间 ID 集合
 * 用户左滑选择"标为未读"时写入，进入聊天室或标记已读时移除
 * 持久化到 AsyncStorage，确保切换 tab / 重载列表后仍然显示未读标记
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'im_manual_unread_rids';

/** 内存缓存，避免每次都读 AsyncStorage */
let cache: Set<string> | null = null;

async function ensureLoaded(): Promise<Set<string>> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    cache = new Set();
  }
  return cache;
}

async function persist(): Promise<void> {
  if (!cache) return;
  try {
    if (cache.size === 0) {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...cache]));
    }
  } catch {
    // ignore
  }
}

/** 标记房间为手动未读 */
export async function addManualUnread(rid: string): Promise<void> {
  const set = await ensureLoaded();
  set.add(rid);
  await persist();
}

/** 移除手动未读标记（进入聊天室 / 标记已读时调用） */
export async function removeManualUnread(rid: string): Promise<void> {
  const set = await ensureLoaded();
  if (!set.has(rid)) return;
  set.delete(rid);
  await persist();
}

/** 判断房间是否被手动标记为未读 */
export async function getManualUnreadRids(): Promise<Set<string>> {
  return ensureLoaded();
}

/** 同步判断（仅在缓存已加载后使用） */
export function isManualUnread(rid: string): boolean {
  return cache?.has(rid) ?? false;
}
