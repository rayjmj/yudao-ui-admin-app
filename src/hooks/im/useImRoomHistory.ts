/**
 * IM 聊天室历史消息加载 Hook
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getRoomHistory } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';
import {
  getRoomMessagesMemory,
  setRoomMessagesMemory,
  getCachedRoomMessagesAllowStale,
  setCachedRoomMessages,
} from '@/src/services/im/imCache';
import { isPrefetchInFlight } from '@/src/services/im/prefetchRoomHistories';
import {
  getRecallPlaceholders,
  mergePlaceholdersWithHistory,
} from '@/src/utils/imRecallPlaceholders';

const LOAD_TIMEOUT_MS = 10000;
const CACHE_READ_TIMEOUT_MS = 2000;
const SAFETY_TIMEOUT_MS = 15000;

export interface UseImRoomHistoryParams {
  roomId: string | undefined;
  type: string;
  effectiveRoomId: string;
  memMessages: RcMessage[] | null;
  isNewChat: boolean;
}

export interface UseImRoomHistoryResult {
  loadHistory: () => Promise<void>;
  loadMoreHistory: () => Promise<void>;
  loading: boolean;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  loadingMore: boolean;
  loadFailed: boolean;
  hasMoreHistory: boolean;
  messages: RcMessage[];
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>;
  lastLoadHistoryAtRef: React.MutableRefObject<number>;
}

export function useImRoomHistory({
  roomId,
  type,
  effectiveRoomId,
  memMessages,
  isNewChat,
}: UseImRoomHistoryParams): UseImRoomHistoryResult {
  const [messages, setMessages] = useState<RcMessage[]>(() => memMessages ?? []);
  const [loading, setLoading] = useState(() => !(memMessages && memMessages.length > 0));
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  const loadIdRef = useRef(0);
  const lastLoadHistoryAtRef = useRef<number>(0);
  const loadFailedRetryRef = useRef(false);

  const loadHistory = useCallback(async () => {
    if (!roomId || roomId === 'new') return;
    const loadId = ++loadIdRef.current;
    const mem = getRoomMessagesMemory(roomId, type);
    const hadMemory = !!(mem?.length);
    if (!hadMemory) setLoading(true);
    setLoadFailed(false);
    setHasMoreHistory(true);

    if (hadMemory && mem && loadId === loadIdRef.current) {
      const placeholders = await getRecallPlaceholders(roomId);
      if (loadId === loadIdRef.current) {
        const merged = mergePlaceholdersWithHistory(mem, placeholders) as RcMessage[];
        setMessages(merged);
        setLoading(false);
        setLoadFailed(false);
      }
    }

    const cachePromise = getCachedRoomMessagesAllowStale(roomId, type);
    const cacheTimeout = new Promise<RcMessage[] | null>((resolve) => {
      setTimeout(() => resolve(null), CACHE_READ_TIMEOUT_MS);
    });
    const cached = await Promise.race([cachePromise, cacheTimeout]);
    if (cached?.length && loadId === loadIdRef.current) {
      const placeholders = await getRecallPlaceholders(roomId);
      if (loadId === loadIdRef.current) {
        const merged = mergePlaceholdersWithHistory(cached, placeholders) as RcMessage[];
        setMessages(merged);
        setLoading(false);
        setLoadFailed(false);
        setRoomMessagesMemory(roomId, type, cached);
      }
    }

    const waitForPrefetchMs = 4000;
    const pollIntervalMs = 150;
    if (isPrefetchInFlight(roomId, type)) {
      const deadLine = Date.now() + waitForPrefetchMs;
      while (Date.now() < deadLine && loadId === loadIdRef.current) {
        await new Promise((r) => setTimeout(r, pollIntervalMs));
        const mem = getRoomMessagesMemory(roomId, type);
        if (mem?.length) {
          const placeholders = await getRecallPlaceholders(roomId);
          if (loadId === loadIdRef.current) {
            const merged = mergePlaceholdersWithHistory(mem, placeholders) as RcMessage[];
            setMessages(merged);
            setHasMoreHistory(mem.length >= 50);
            setLoadFailed(false);
            setLoading(false);
          }
          return;
        }
      }
    }

    let timedOut = false;
    const doLoad = async (isRetry = false): Promise<void> => {
      try {
        const list = await getRoomHistory(roomId, type, 50);
        if (loadId !== loadIdRef.current || timedOut) return;
        const placeholders = await getRecallPlaceholders(roomId);
        if (loadId !== loadIdRef.current || timedOut) return;
        const mergedFromServer = mergePlaceholdersWithHistory(list, placeholders) as RcMessage[];
        setMessages((prev) => {
          if (!prev.length) {
            setCachedRoomMessages(roomId, type, mergedFromServer);
            setRoomMessagesMemory(roomId, type, mergedFromServer);
            return mergedFromServer;
          }
          const byId = new Map<string, RcMessage>();
          for (const m of prev) byId.set(m._id, m);
          for (const m of mergedFromServer) {
            const existing = byId.get(m._id);
            if (!existing) {
              byId.set(m._id, m);
            } else {
              const existingTs = new Date(existing.ts).getTime();
              const newTs = new Date(m.ts).getTime();
              if (newTs > existingTs) byId.set(m._id, m);
            }
          }
          const mergedAll = Array.from(byId.values()).sort(
            (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
          );
          setCachedRoomMessages(roomId, type, mergedAll);
          setRoomMessagesMemory(roomId, type, mergedAll);
          return mergedAll;
        });
        setHasMoreHistory(list.length >= 50);
        lastLoadHistoryAtRef.current = Date.now();
        setLoadFailed(false);
        if (!isRetry && list.length === 0 && placeholders.length > 0) {
          setTimeout(() => {
            if (loadIdRef.current !== loadId) return;
            doLoad(true);
          }, 500);
          return;
        }
      } catch {
        if (loadId === loadIdRef.current && !cached?.length) {
          setMessages([]);
          setLoadFailed(true);
        }
      } finally {
        if (loadId === loadIdRef.current) setLoading(false);
      }
    };

    const mainTimeout = new Promise<void>((resolve) => {
      setTimeout(() => {
        timedOut = true;
        resolve();
      }, LOAD_TIMEOUT_MS);
    });

    await Promise.race([doLoad(), mainTimeout]).finally(() => {
      if (loadId === loadIdRef.current) {
        setLoading(false);
        if (timedOut) setLoadFailed(true);
      }
    });
  }, [roomId, type]);

  useEffect(() => {
    if (!roomId || roomId === 'new' || isNewChat) return;
    const t = setTimeout(() => {
      setLoading(false);
      setLoadFailed(true);
    }, SAFETY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [roomId, isNewChat]);

  useEffect(() => {
    if (!loadFailed || !roomId || roomId === 'new' || isNewChat) return;
    if (loadFailedRetryRef.current) return;
    loadFailedRetryRef.current = true;
    const t = setTimeout(() => {
      loadHistory();
    }, 2000);
    return () => clearTimeout(t);
  }, [loadFailed, roomId, isNewChat, loadHistory]);

  useEffect(() => {
    loadFailedRetryRef.current = false;
  }, [roomId, type]);

  const loadMoreHistory = useCallback(async () => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || loadingMore || !hasMoreHistory || messages.length === 0) return;
    const oldestTs = messages[messages.length - 1]?.ts;
    if (!oldestTs) return;
    setLoadingMore(true);
    try {
      const list = await getRoomHistory(effectiveRoomId, type, 50, oldestTs);
      if (list.length < 50) setHasMoreHistory(false);
      const placeholders = await getRecallPlaceholders(effectiveRoomId);
      const oldestTime = new Date(oldestTs).getTime();
      const placeholdersInRange = placeholders.filter((p) => new Date(p.ts).getTime() < oldestTime);
      const merged = mergePlaceholdersWithHistory(list, placeholdersInRange) as RcMessage[];
      if (merged.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id));
          const newOnes = merged.filter((m) => !existingIds.has(m._id));
          return newOnes.length > 0 ? [...prev, ...newOnes] : prev;
        });
      }
    } finally {
      setLoadingMore(false);
    }
  }, [effectiveRoomId, type, loadingMore, hasMoreHistory, messages]);

  return {
    loadHistory,
    loadMoreHistory,
    loading,
    setLoading,
    loadingMore,
    loadFailed,
    hasMoreHistory,
    messages,
    setMessages,
    lastLoadHistoryAtRef,
  };
}
