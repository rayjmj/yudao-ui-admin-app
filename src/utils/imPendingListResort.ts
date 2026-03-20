/**
 * 本地删除消息后，会话列表需按「有效最后一条」重排。
 * 鸿蒙等场景下 IM 在根栈、消息 Tab 可能未挂载或收不到 DeviceEventEmitter，
 * 通过 pending 队列在消息 Tab 获得焦点时再补一次，与事件监听互为兜底。
 */
export type PendingListResort = { rid: string; roomType: string };

const queue: PendingListResort[] = [];

export function markConversationNeedsListResort(rid: string, roomType: string): void {
  if (!rid) return;
  const rt = roomType || 'd';
  if (queue.some((x) => x.rid === rid)) return;
  queue.push({ rid, roomType: rt });
}

/** 事件已处理时清掉对应项，避免 focus 时再跑一遍 */
export function clearPendingListResortForRid(rid: string): void {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].rid === rid) queue.splice(i, 1);
  }
}

export function drainPendingListResort(): PendingListResort[] {
  const out = [...queue];
  queue.length = 0;
  return out;
}
