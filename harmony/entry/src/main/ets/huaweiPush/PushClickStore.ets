/**
 * 推送点击存储：冷启动时 EntryAbility 写入 want.parameters，TurboModule 读取并清除
 */
let pendingExtras: Record<string, Object> | null = null;

export function setPendingExtras(extras: Record<string, Object>): void {
  pendingExtras = extras;
}

export function getAndClearPendingExtras(): Record<string, Object> | null {
  const v = pendingExtras;
  pendingExtras = null;
  return v;
}
