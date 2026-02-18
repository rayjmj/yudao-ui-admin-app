/**
 * 刚发送的消息缓存：返回列表时立即展示，不等后端刷新（乐观更新）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const IM_RECENT_SENT_KEY = 'im_recent_sent';

export type RecentSentMap = Record<string, { msg: string; ts: string }>;

export async function getRecentSentMap(): Promise<RecentSentMap> {
  try {
    const raw = await AsyncStorage.getItem(IM_RECENT_SENT_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      const result: RecentSentMap = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object' && 'msg' in v && typeof (v as { msg: unknown }).msg === 'string') {
          const ent = v as { msg: string; ts?: string };
          result[k] = { msg: ent.msg, ts: ent.ts ?? new Date().toISOString() };
        }
      }
      return result;
    }
  } catch {
    // ignore
  }
  return {};
}

export async function saveRecentSent(rid: string, msg: string, ts?: string): Promise<void> {
  const map = await getRecentSentMap();
  map[rid] = { msg, ts: ts ?? new Date().toISOString() };
  await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
}

export async function clearRecentSent(rid: string): Promise<void> {
  const map = await getRecentSentMap();
  delete map[rid];
  await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
}

export async function clearRecentSentForRids(rids: string[]): Promise<void> {
  if (rids.length === 0) return;
  const map = await getRecentSentMap();
  for (const rid of rids) delete map[rid];
  await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
}

export async function clearAllRecentSent(): Promise<void> {
  await AsyncStorage.removeItem(IM_RECENT_SENT_KEY);
}
