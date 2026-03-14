/**
 * 已保存群聊工具函数
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getHiddenRoomIds, setHiddenRoomIds } from '@/src/services/im/rocketChat';
import { IM_HIDDEN_RIDS_KEY } from '@/src/features/message/messageConstants';

/** 重新从「已保存群聊」进入群时，若之前在消息列表中被设置为「不显示」，这里主动取消隐藏 */
export async function ensureRoomUnhidden(rid: string): Promise<void> {
  if (!rid) return;
  try {
    const serverHidden = await getHiddenRoomIds();
    let list = Array.isArray(serverHidden) ? serverHidden : [];
    const rawLocal = await AsyncStorage.getItem(IM_HIDDEN_RIDS_KEY);
    if (rawLocal) {
      try {
        const localArr = JSON.parse(rawLocal) as string[];
        if (Array.isArray(localArr)) {
          list = Array.from(new Set([...list, ...localArr]));
        }
      } catch {
        // ignore
      }
    }
    if (!list.includes(rid)) return;
    const next = list.filter((x) => x !== rid);
    await AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(next));
    setHiddenRoomIds(next).catch(() => {});
  } catch {
    // 忽略错误，不影响进群
  }
}
