/**
 * IM 聊天草稿存储（微信风格：未发送的消息保存到列表预览，红色显示）
 * key: roomId 或 new:${otherUserId}
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const IM_DRAFTS_KEY = 'im_drafts';

export type DraftMap = Record<string, string>;

export async function getDraftMap(): Promise<DraftMap> {
  try {
    const raw = await AsyncStorage.getItem(IM_DRAFTS_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      const result: DraftMap = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && v.trim()) result[k] = v.trim();
      }
      return result;
    }
  } catch {
    // ignore
  }
  return {};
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
}

export async function clearDraft(key: string): Promise<void> {
  const map = await getDraftMap();
  delete map[key];
  await AsyncStorage.setItem(IM_DRAFTS_KEY, JSON.stringify(map));
}

/** 房间草稿 key：正常房间用 roomId，新会话用 new:otherUserId */
export function getDraftKey(roomId: string | undefined, otherUserId?: string): string {
  if (roomId && roomId !== 'new') return roomId;
  if (otherUserId) return `new:${otherUserId}`;
  return '';
}
