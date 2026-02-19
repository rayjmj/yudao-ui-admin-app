/**
 * IM 聊天草稿存储（微信风格：未发送的消息保存到列表预览，红色显示）
 * key: roomId 或 new:${otherUserId}
 * 与服务端同步，换设备可见
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDraftsFromServer, setDraftsOnServer } from '@/src/services/im/rocketChat';

const IM_DRAFTS_KEY = 'im_drafts';

export type DraftMap = Record<string, string>;

function normalizeDraftMap(obj: Record<string, unknown> | null): DraftMap {
  if (!obj || typeof obj !== 'object') return {};
  const result: DraftMap = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string' && v.trim()) result[k] = v.trim();
  }
  return result;
}

export async function getDraftMap(): Promise<DraftMap> {
  try {
    const server = await getDraftsFromServer();
    if (server && typeof server === 'object' && Object.keys(server).length >= 0) {
      const map = normalizeDraftMap(server as Record<string, unknown>);
      await AsyncStorage.setItem(IM_DRAFTS_KEY, JSON.stringify(map));
      return map;
    }
  } catch {
    // ignore, fallback to local
  }
  try {
    const raw = await AsyncStorage.getItem(IM_DRAFTS_KEY);
    if (!raw) return {};
    return normalizeDraftMap(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return {};
  }
}

export async function saveDraft(key: string, text: string): Promise<void> {
  const map = await getDraftMap();
  const trimmed = text.trim();
  if (trimmed) {
    map[key] = trimmed;
  } else {
    delete map[key];
  }
  await AsyncStorage.setItem(IM_DRAFTS_KEY, JSON.stringify(map));
  setDraftsOnServer(map).catch(() => {});
}

export async function clearDraft(key: string): Promise<void> {
  const map = await getDraftMap();
  delete map[key];
  await AsyncStorage.setItem(IM_DRAFTS_KEY, JSON.stringify(map));
  setDraftsOnServer(map).catch(() => {});
}

/** 房间草稿 key：正常房间用 roomId，新会话用 new:otherUserId */
export function getDraftKey(roomId: string | undefined, otherUserId?: string): string {
  if (roomId && roomId !== 'new') return roomId;
  if (otherUserId) return `new:${otherUserId}`;
  return '';
}
