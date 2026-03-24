/**
 * IM 聊天室历史消息加载 Hook
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { getRoomHistory } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';
import {
  getRoomMessagesMemory,
  setRoomMessagesMemory,
  getCachedRoomMessagesAllowStale,
  setCachedRoomMessages,
} from '@/src/services/im/imCache';
import { localDb, dbRowToMessage } from '@/src/services/localDb';
import { isPrefetchInFlight } from '@/src/services/im/prefetchRoomHistories';
import {
  getRecallPlaceholders,
  mergePlaceholdersWithHistory,
} from '@/src/utils/imRecallPlaceholders';
import {
  getDeletedMsgIds,
  getDeletedMsgIdsSync,
  isDeletedMsgCachePrimed,
} from '@/src/utils/imDeletedMessages';

const LOAD_TIMEOUT_MS = 10000;
/** 本地库首连可能较慢，但不应拖住网络请求；超时后交给网络补全 */
const CACHE_READ_TIMEOUT_MS = 600;
const SAFETY_TIMEOUT_MS = 15000;

/** 将服务端/本地库列表合并进当前列表：按 _id 去重、较新 ts 优先，并去掉已被服务端确认的 opt- 通话占位 */
function mergeRoomHistoryWithServer(prev: RcMessage[], mergedFromServer: RcMessage[]): RcMessage[] {
  if (!prev.length) return mergedFromServer;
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
  for (const m of prev) {
    if (!m._id?.startsWith?.('opt-')) continue;
    const sameInServer = mergedFromServer.some(
      (s) => s.t === m.t && Number(s.extra?.callId) === Number(m.extra?.callId)
    );
    if (sameInServer) byId.delete(m._id);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
  );
}

/** 首屏消息：在「已删除 id 快照」未从存储加载前不展示内存列表，避免已删消息闪一下（鸿蒙上 AsyncStorage 更慢更明显） */
function computeInitialMessages(
  roomId: string | undefined,
  isNewChat: boolean,
  mem: RcMessage[] | null
): RcMessage[] {
  if (isNewChat || !roomId || roomId === 'new') return mem ?? [];
  const m = mem ?? [];
  if (!m.length) return m;
  if (!isDeletedMsgCachePrimed()) return [];
  const deleted = getDeletedMsgIdsSync(roomId);
  return m.filter((msg) => !deleted.has(msg._id));
}

function computeInitialLoading(
  roomId: string | undefined,
  isNewChat: boolean,
  mem: RcMessage[] | null
): boolean {
  if (isNewChat) return !(mem && mem.length > 0);
  if (!roomId || roomId === 'new') return !(mem && mem.length > 0);
  const hasMem = !!(mem && mem.length > 0);
  if (!hasMem) return true;
  if (!isDeletedMsgCachePrimed()) return true;
  return false;
}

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
  const [messages, setMessages] = useState<RcMessage[]>(() =>
    computeInitialMessages(roomId, isNewChat, memMessages)
  );
  const [loading, setLoading] = useState(() => computeInitialLoading(roomId, isNewChat, memMessages));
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
      const [placeholders, deletedSet] = await Promise.all([
        getRecallPlaceholders(roomId),
        getDeletedMsgIds(roomId),
      ]);
      if (loadId === loadIdRef.current) {
        const memFiltered = mem.filter((m) => !deletedSet.has(m._id));
        const merged = mergePlaceholdersWithHistory(memFiltered, placeholders) as RcMessage[];
        setMessages(merged);
        setLoading(false);
        setLoadFailed(false);
      }
    }

    /** 已有任意渠道把消息铺到界面（用于网络失败时是否清空） */
    let surfaceDataShown = hadMemory && !!(mem?.length);

    const waitForPrefetchMs = 4000;
    const prefetchPollMs = 100;

    const runCache = async (): Promise<void> => {
      const cached = await Promise.race([
        getCachedRoomMessagesAllowStale(roomId, type),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), CACHE_READ_TIMEOUT_MS)),
      ]);
      if (!cached?.length || loadId !== loadIdRef.current) return;
      const [placeholders, deletedSet] = await Promise.all([
        getRecallPlaceholders(roomId),
        getDeletedMsgIds(roomId),
      ]);
      if (loadId !== loadIdRef.current) return;
      const cacheFiltered = cached.filter((m) => !deletedSet.has(m._id));
      const mergedFromCache = mergePlaceholdersWithHistory(cacheFiltered, placeholders) as RcMessage[];
      if (hadMemory) {
        setMessages((prev) => {
          const mergedAll = mergeRoomHistoryWithServer(prev, mergedFromCache);
          setRoomMessagesMemory(roomId, type, mergedAll);
          setCachedRoomMessages(roomId, type, mergedAll);
          return mergedAll;
        });
      } else {
        setMessages(mergedFromCache);
        setRoomMessagesMemory(roomId, type, mergedFromCache);
        setCachedRoomMessages(roomId, type, mergedFromCache);
      }
      surfaceDataShown = true;
      setLoadFailed(false);
      if (loadId === loadIdRef.current) setLoading(false);
    };

    const runPrefetchPoll = async (): Promise<void> => {
      if (!isPrefetchInFlight(roomId, type)) return;
      const deadLine = Date.now() + waitForPrefetchMs;
      while (Date.now() < deadLine && loadId === loadIdRef.current) {
        await new Promise((r) => setTimeout(r, prefetchPollMs));
        const memPoll = getRoomMessagesMemory(roomId, type);
        if (!memPoll?.length) continue;
        const [placeholders, deletedSet] = await Promise.all([
          getRecallPlaceholders(roomId),
          getDeletedMsgIds(roomId),
        ]);
        if (loadId !== loadIdRef.current) return;
        const memFiltered = memPoll.filter((m) => !deletedSet.has(m._id));
        const merged = mergePlaceholdersWithHistory(memFiltered, placeholders) as RcMessage[];
        setMessages((prev) => mergeRoomHistoryWithServer(prev, merged));
        setHasMoreHistory(memFiltered.length >= 50);
        surfaceDataShown = true;
        setLoadFailed(false);
        if (loadId === loadIdRef.current) setLoading(false);
        return;
      }
    };

    let timedOut = false;
    let networkFailed = false;
    const runNetwork = async (): Promise<void> => {
      const mainTimeout = new Promise<void>((resolve) => {
        setTimeout(() => {
          timedOut = true;
          resolve();
        }, LOAD_TIMEOUT_MS);
      });

      const doLoad = async (isRetry = false): Promise<void> => {
        try {
          const list = await getRoomHistory(roomId, type, 50);
          if (loadId !== loadIdRef.current || timedOut) return;
          const [placeholders, deletedSet] = await Promise.all([
            getRecallPlaceholders(roomId),
            getDeletedMsgIds(roomId),
          ]);
          if (loadId !== loadIdRef.current || timedOut) return;
          const filtered = list.filter((m) => !deletedSet.has(m._id));
          const mergedFromServer = mergePlaceholdersWithHistory(filtered, placeholders) as RcMessage[];
          setMessages((prev) => {
            const mergedAll = mergeRoomHistoryWithServer(prev, mergedFromServer);
            setCachedRoomMessages(roomId, type, mergedAll);
            setRoomMessagesMemory(roomId, type, mergedAll);
            return mergedAll;
          });
          setHasMoreHistory(list.length >= 50);
          lastLoadHistoryAtRef.current = Date.now();
          surfaceDataShown = true;
          setLoadFailed(false);
          if (!isRetry && list.length === 0 && placeholders.length > 0) {
            setTimeout(() => {
              if (loadIdRef.current !== loadId) return;
              void doLoad(true);
            }, 500);
            return;
          }
        } catch {
          networkFailed = true;
        } finally {
          if (loadId === loadIdRef.current) setLoading(false);
        }
      };

      await Promise.race([doLoad(), mainTimeout]);
      if (loadId === loadIdRef.current) setLoading(false);
    };

    // 冷启动原顺序：等本地库 → 再等预取 → 最后才请求网络，首屏极慢。改为三路并行，谁先回来谁先出字。
    await Promise.all([runCache(), runPrefetchPoll(), runNetwork()]);

    if (loadId === loadIdRef.current) {
      setLoading(false);
      // 并行阶段不在 catch 里判失败，避免「网络先报错、本地库稍后成功」误清空
      if (!surfaceDataShown && (networkFailed || timedOut)) {
        setMessages([]);
        setLoadFailed(true);
      }
    }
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

  // 通话/会议 overlay 结束时刷新本会话消息，使「群通话已结束」等状态及时展示；延迟拉取确保服务端已落库
  const MEETING_ENDED_REFRESH_DELAY_MS = 500;
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const sub = DeviceEventEmitter.addListener(
      'MeetingEnded',
      (e: { conversationId?: string | null }) => {
        if (e?.conversationId === effectiveRoomId) {
          refreshTimer = setTimeout(() => {
            refreshTimer = null;
            loadHistory();
          }, MEETING_ENDED_REFRESH_DELAY_MS);
        }
      }
    );
    return () => {
      if (refreshTimer != null) clearTimeout(refreshTimer);
      sub.remove();
    };
  }, [effectiveRoomId, loadHistory]);

  // 乐观更新：挂断后立即在本地插入「通话已结束」，与微信等主流 App 一致
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    const sub = DeviceEventEmitter.addListener(
      'ImRoomOptimisticCallEnded',
      (e: { conversationId?: string; message?: RcMessage }) => {
        if (e?.conversationId === effectiveRoomId && e?.message) {
          setMessages((prev) => {
            if (prev.some((m) => m._id === e.message!._id)) return prev;
            const next = [e.message!, ...prev];
            setRoomMessagesMemory(effectiveRoomId, type, next);
            setCachedRoomMessages(effectiveRoomId, type, next);
            return next;
          });
        }
      }
    );
    return () => sub.remove();
  }, [effectiveRoomId, type]);

  // 乐观更新：发起通话后立即在本地插入「语音通话/视频通话 · xxx 发起」，避免卡片延迟 2～3 分钟才出现
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    const sub = DeviceEventEmitter.addListener(
      'ImRoomOptimisticCallStarted',
      (e: { conversationId?: string; message?: RcMessage }) => {
        if (e?.conversationId === effectiveRoomId && e?.message) {
          setMessages((prev) => {
            if (prev.some((m) => m._id === e.message!._id)) return prev;
            const next = [e.message!, ...prev];
            setRoomMessagesMemory(effectiveRoomId, type, next);
            setCachedRoomMessages(effectiveRoomId, type, next);
            return next;
          });
        }
      }
    );
    return () => sub.remove();
  }, [effectiveRoomId, type]);

  // 从选择器页面（审批/云盘文件）发送自定义消息后，立即刷新聊天记录
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    const sub = DeviceEventEmitter.addListener(
      'ImCustomMessageSent',
      (e: { conversationId?: string }) => {
        if (e?.conversationId === effectiveRoomId) {
          loadHistory();
        }
      }
    );
    return () => sub.remove();
  }, [effectiveRoomId, loadHistory]);

  const loadMoreHistory = useCallback(async () => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || loadingMore || !hasMoreHistory || messages.length === 0) return;
    const oldestTs = messages[messages.length - 1]?.ts;
    if (!oldestTs) return;
    setLoadingMore(true);
    try {
      // 优先从 LocalDb 读取更早的消息，减少网络请求
      let list: RcMessage[] = [];
      let fromLocal = false;
      try {
        const dbRows = await localDb.getMessages(effectiveRoomId, 50, oldestTs);
        if (dbRows.length > 0) {
          list = dbRows.map(dbRowToMessage);
          fromLocal = true;
        }
      } catch { /* fallback to API */ }

      if (list.length < 50) {
        // 本地不足一页，向服务端请求补齐
        const serverList = await getRoomHistory(effectiveRoomId, type, 50, oldestTs);
        if (fromLocal && serverList.length > 0) {
          const localIds = new Set(list.map((m) => m._id));
          const extra = serverList.filter((m) => !localIds.has(m._id));
          list = [...list, ...extra].sort(
            (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
          );
        } else if (!fromLocal) {
          list = serverList;
        }
        if (list.length < 50) setHasMoreHistory(false);
      }

      const [placeholders, deletedSet] = await Promise.all([
        getRecallPlaceholders(effectiveRoomId),
        getDeletedMsgIds(effectiveRoomId),
      ]);
      const oldestTime = new Date(oldestTs).getTime();
      const placeholdersInRange = placeholders.filter((p) => new Date(p.ts).getTime() < oldestTime);
      const filtered = list.filter((m) => !deletedSet.has(m._id));
      const merged = mergePlaceholdersWithHistory(filtered, placeholdersInRange) as RcMessage[];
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
