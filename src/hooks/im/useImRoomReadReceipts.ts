/**
 * IM 聊天室已读回执 Hook：私聊时拉取自己消息的已读状态（限最近 3 条 + 2s 防抖 + 15s 冷却）
 */
import { useEffect, useRef, useState } from 'react';
import { getMessageReadReceipts } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';

const READ_RECEIPT_LIMIT = 3;
const READ_RECEIPT_DEBOUNCE_MS = 2000;
const READ_RECEIPT_COOLDOWN_MS = 15000;

export interface UseImRoomReadReceiptsParams {
  messages: RcMessage[];
  type: string;
  effectiveRoomId: string;
  currentRcUserId: string;
}

export interface UseImRoomReadReceiptsResult {
  readReceiptMap: Record<string, boolean>;
  setReadReceiptMap: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

export function useImRoomReadReceipts({
  messages,
  type,
  effectiveRoomId,
  currentRcUserId,
}: UseImRoomReadReceiptsParams): UseImRoomReadReceiptsResult {
  const [readReceiptMap, setReadReceiptMap] = useState<Record<string, boolean>>({});
  const lastReadReceiptRoomRef = useRef<string | null>(null);
  const lastReadReceiptTimeRef = useRef(0);
  const readReceiptDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (type !== 'd' || !effectiveRoomId || effectiveRoomId === 'new' || !currentRcUserId) return;
    const selfMsgIds = messages
      .filter((m) => m.u?._id === currentRcUserId)
      .slice(0, READ_RECEIPT_LIMIT)
      .map((m) => m._id);
    if (selfMsgIds.length === 0) return;
    if (readReceiptDebounceRef.current) clearTimeout(readReceiptDebounceRef.current);
    readReceiptDebounceRef.current = setTimeout(() => {
      readReceiptDebounceRef.current = null;
      const now = Date.now();
      if (
        lastReadReceiptRoomRef.current === effectiveRoomId &&
        now - lastReadReceiptTimeRef.current < READ_RECEIPT_COOLDOWN_MS
      ) return;
      lastReadReceiptRoomRef.current = effectiveRoomId;
      lastReadReceiptTimeRef.current = now;
      Promise.all(selfMsgIds.map((id) => getMessageReadReceipts(id)))
        .then((results) => {
          const next: Record<string, boolean> = {};
          results.forEach((receipts, i) => {
            const msgId = selfMsgIds[i];
            const isRead = receipts.some((r) => r.user?._id && r.user._id !== currentRcUserId);
            next[msgId] = isRead;
          });
          setReadReceiptMap((prev) => ({ ...prev, ...next }));
        })
        .catch(() => {});
    }, READ_RECEIPT_DEBOUNCE_MS);
    return () => {
      if (readReceiptDebounceRef.current) clearTimeout(readReceiptDebounceRef.current);
    };
  }, [messages, type, effectiveRoomId, currentRcUserId]);

  return { readReceiptMap, setReadReceiptMap };
}
