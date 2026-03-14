/**
 * 计算已结束的通话 ID 集合（用于判断群呼/单呼是否已结束）
 */
import { useMemo } from 'react';
import type { RcMessage } from '@/src/services/im/rocketChat';

export function useImRoomEndedCallIds(messages: RcMessage[]): Set<number> {
  return useMemo(() => {
    const ids = new Set<number>();
    const endedCallIdsByExtra = new Set<number>();
    const endTimestamps: number[] = [];
    for (const m of messages) {
      if (m.t === 'group_call_ended' || m.t === 'call_ended' || m.t === 'call_missed') {
        const cId = Number(m.extra?.callId ?? 0);
        if (cId > 0) endedCallIdsByExtra.add(cId);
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
    return ids;
  }, [messages]);
}
