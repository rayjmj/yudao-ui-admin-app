/**
 * 计算已结束的通话 ID 集合（用于判断群呼/单呼是否已结束）
 * @param messages 当前会话消息列表
 * @param extraEndedCallIds 本地「刚结束」的 callId（如 overlay 挂断后尚未收到服务端 group_call_ended 时先标为已结束）
 */
import { useMemo } from 'react';
import type { RcMessage } from '@/src/services/im/rocketChat';

export function useImRoomEndedCallIds(
  messages: RcMessage[],
  extraEndedCallIds?: Set<number> | null
): Set<number> {
  return useMemo(() => {
    const ids = new Set<number>();
    const endedCallIdsByExtra = new Set<number>();
    const endTimestamps: number[] = [];

    // 按列表顺序记录「最近一次」的 group_call_started / call_started 的 callId，用于结束消息缺少 callId 时推断
    let lastGroupCallId = 0;
    let lastSingleCallId = 0;

    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (m.t === 'group_call_started') {
        const cId = Number(m.extra?.callId ?? 0);
        if (cId > 0) lastGroupCallId = cId;
        continue;
      }
      if (m.t === 'call_started') {
        const cId = Number(m.extra?.callId ?? 0);
        if (cId > 0) lastSingleCallId = cId;
        continue;
      }
      if (m.t === 'group_call_ended' || m.t === 'call_ended' || m.t === 'call_missed') {
        const cId = Number(m.extra?.callId ?? 0);
        if (cId > 0) {
          endedCallIdsByExtra.add(cId);
        } else if (m.t === 'group_call_ended' && lastGroupCallId > 0) {
          endedCallIdsByExtra.add(lastGroupCallId);
        } else if ((m.t === 'call_ended' || m.t === 'call_missed') && lastSingleCallId > 0) {
          endedCallIdsByExtra.add(lastSingleCallId);
        }
        const ts = new Date(m.ts).getTime();
        if (ts > 0) endTimestamps.push(ts);
      }
    }

    const latestEndTs = endTimestamps.length > 0 ? Math.max(...endTimestamps) : 0;
    const now = Date.now();
    const MAX_ACTIVE_AGE = 2 * 60 * 60 * 1000;

    for (const m of messages) {
      if (m.t !== 'group_call_started' && m.t !== 'call_started') continue;
      const cId = Number(m.extra?.callId ?? 0);
      if (cId <= 0) continue;
      if (endedCallIdsByExtra.has(cId)) {
        ids.add(cId);
        continue;
      }
      const startTs = new Date(m.ts).getTime();
      if (latestEndTs > 0 && startTs < latestEndTs) {
        ids.add(cId);
        continue;
      }
      if (startTs > 0 && now - startTs > MAX_ACTIVE_AGE) ids.add(cId);
    }
    if (extraEndedCallIds?.size) {
      extraEndedCallIds.forEach((id) => ids.add(id));
    }
    return ids;
  }, [messages, extraEndedCallIds]);
}
