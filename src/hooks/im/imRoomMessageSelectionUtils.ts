/**
 * IM 聊天室多选相关工具：可见范围裁剪、选到这里
 */
import type { RcMessage } from '@/src/services/im/rocketChat';

export function trimSelectionToVisibleRange(
  messages: RcMessage[],
  viewableIndices: Set<number>,
  selectedIds: Set<string>,
  setSelectedMsgIds: React.Dispatch<React.SetStateAction<Set<string>>>
): void {
  if (selectedIds.size === 0 || messages.length === 0 || viewableIndices.size === 0) return;
  const selectedIndices = messages
    .map((m, i) => (selectedIds.has(m._id) ? i : -1))
    .filter((i) => i >= 0);
  if (selectedIndices.length === 0) return;
  const minSel = Math.min(...selectedIndices);
  const maxSel = Math.max(...selectedIndices);
  const minVis = Math.min(...viewableIndices);
  const minI = Math.max(Math.min(minSel, minVis), minVis);
  const maxI = Math.max(maxSel, minVis);
  const keep = new Set<string>();
  for (let i = minI; i <= maxI; i++) {
    if (messages[i] && selectedIds.has(messages[i]._id)) keep.add(messages[i]._id);
  }
  setSelectedMsgIds((prev) => {
    if (prev.size === keep.size && [...prev].every((id) => keep.has(id))) return prev;
    return keep;
  });
}

export function buildSelectToHereRange(
  messages: RcMessage[],
  viewableIndices: Set<number>,
  selectedIds: Set<string>
): Set<string> {
  if (selectedIds.size === 0 || viewableIndices.size === 0 || messages.length === 0) {
    return new Set();
  }
  const selectedIndices = messages
    .map((m, i) => (selectedIds.has(m._id) ? i : -1))
    .filter((i) => i >= 0);
  if (selectedIndices.length === 0) return new Set();
  const minSel = Math.min(...selectedIndices);
  const maxSel = Math.max(...selectedIndices);
  const minVis = Math.min(...viewableIndices);
  const minI = Math.max(Math.min(minSel, minVis), minVis);
  const maxI = Math.max(maxSel, minVis);
  const next = new Set<string>();
  for (let i = minI; i <= maxI; i++) {
    if (messages[i]) next.add(messages[i]._id);
  }
  return next;
}
