/**
 * 撤回消息通知：聊天室撤回成功后通知消息列表更新预览
 * 支持：1) 监听器实时更新 2) 待处理队列（消息列表未挂载时，下次 focus 时应用）
 */
type RecallListener = (rid: string) => void;
const listeners = new Set<RecallListener>();
const pendingRids = new Set<string>();

export function onMessageRecalled(listener: RecallListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyMessageRecalled(rid: string): void {
  pendingRids.add(rid);
  listeners.forEach((l) => l(rid));
}

/** 获取并清空待处理的撤回房间 ID，用于消息列表 focus 时补刷 */
export function consumePendingRecalledRids(): string[] {
  const rids = [...pendingRids];
  pendingRids.clear();
  return rids;
}
