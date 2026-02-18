/**
 * 离线发送队列：断网时消息加入队列，联网后自动重发
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sendMessage } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';

const IM_SEND_QUEUE_KEY = 'im_send_queue';

export interface QueuedMessage {
  id: string;
  roomId: string;
  text: string;
  ts: number;
}

async function getQueue(): Promise<QueuedMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(IM_SEND_QUEUE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as QueuedMessage[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

async function setQueue(queue: QueuedMessage[]): Promise<void> {
  await AsyncStorage.setItem(IM_SEND_QUEUE_KEY, JSON.stringify(queue));
}

/** 加入发送队列（发送失败时调用） */
export async function addToSendQueue(roomId: string, text: string): Promise<void> {
  const queue = await getQueue();
  const id = `q_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  queue.push({ id, roomId, text, ts: Date.now() });
  await setQueue(queue);
}

/** 获取队列（用于展示待发条数） */
export async function getSendQueue(): Promise<QueuedMessage[]> {
  return getQueue();
}

/** 移除队列中的某一项 */
export async function removeFromQueue(id: string): Promise<void> {
  const queue = await getQueue();
  const next = queue.filter((q) => q.id !== id);
  if (next.length !== queue.length) await setQueue(next);
}

/** 处理队列：尝试发送所有待发消息，成功则移除并回调 */
export async function processSendQueue(
  onSent?: (roomId: string, msg: RcMessage) => void
): Promise<number> {
  const queue = await getQueue();
  if (queue.length === 0) return 0;
  let sent = 0;
  for (const item of queue) {
    const msg = await sendMessage(item.roomId, item.text);
    if (msg) {
      await removeFromQueue(item.id);
      sent++;
      onSent?.(item.roomId, msg);
    }
  }
  return sent;
}

/** 清除队列（登出时调用） */
export async function clearSendQueue(): Promise<void> {
  await AsyncStorage.removeItem(IM_SEND_QUEUE_KEY);
}
