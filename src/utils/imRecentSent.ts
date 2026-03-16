/**
 * 刚发送的消息缓存：返回列表时立即展示，不等后端刷新（乐观更新）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const IM_RECENT_SENT_KEY = 'im_recent_sent';

export type RecentSentEntry = {
  msg: string;
  ts: string;
  /** 可选类型标记，用于区分通话等特殊预览，避免错误计入未读 */
  type?: 'text' | 'call';
};

export type RecentSentMap = Record<string, RecentSentEntry>;

export async function getRecentSentMap(): Promise<RecentSentMap> {
  try {
    const raw = await AsyncStorage.getItem(IM_RECENT_SENT_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      const result: RecentSentMap = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object' && 'msg' in v && typeof (v as { msg: unknown }).msg === 'string') {
          const ent = v as { msg: string; ts?: string; type?: 'text' | 'call' };
          result[k] = {
            msg: ent.msg,
            ts: ent.ts ?? new Date().toISOString(),
            type: ent.type,
          };
        }
      }
      return result;
    }
  } catch {
    // ignore
  }
  return {};
}

export async function saveRecentSent(
  rid: string,
  msg: string,
  ts?: string,
  type?: 'text' | 'call'
): Promise<void> {
  const map = await getRecentSentMap();
  map[rid] = { msg, ts: ts ?? new Date().toISOString(), type };
  await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
}

export async function clearRecentSent(rid: string): Promise<void> {
  const map = await getRecentSentMap();
  delete map[rid];
  await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
}

/**
 * 仅清除 RC 已同步的 recentSent 条目。
 * 传入 lastMessageMap，只有当 RC 的 lastMessage 有内容时才清除对应的 recentSent，
 * 避免 RC 延迟同步时清掉 recentSent 导致显示"暂无消息"。
 */
export async function clearRecentSentIfSynced(
  rids: string[],
  lastMessageMap: Record<string, { msg: string; ts?: string }>
): Promise<void> {
  if (rids.length === 0) return;
  const map = await getRecentSentMap();
  let changed = false;
  for (const rid of rids) {
    if (!map[rid]) continue;
    const serverMsg = lastMessageMap[rid];
    // 只在服务端有内容时才清除 recentSent
    if (serverMsg?.msg?.trim()) {
      delete map[rid];
      changed = true;
    }
  }
  if (changed) {
    await AsyncStorage.setItem(IM_RECENT_SENT_KEY, JSON.stringify(map));
  }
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
