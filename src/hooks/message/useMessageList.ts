/**
 * 消息列表数据加载、刷新、实时更新
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import {
  getRcToken,
  getImInit,
  updateTokenFromInit,
  getSubscriptions,
  getGroupDisplayNames,
  getBatchUserSettings,
  getRoomSettingsOverrides,
  getHiddenRoomIds,
  type RcSubscription,
} from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { getDraftMap, type DraftMap } from '@/src/utils/imDrafts';
import { getRecentSentMap, clearRecentSentIfSynced, type RecentSentMap } from '@/src/utils/imRecentSent';
import { onMessageRecalled, consumePendingRecalledRids } from '@/src/utils/imRecallNotify';
import {
  getCachedList,
  setCachedList,
  getCachedLastMsg,
  setCachedLastMsg,
  getCachedGroupAvatars,
  setCachedRoomSettings,
  getCachedRoomSettings,
  getCachedGroupDisplayNames,
  setCachedGroupDisplayNames,
  getRoomMessagesMemory,
} from '@/src/services/im/imCache';
import { prefetchRoomHistories } from '@/src/services/im/prefetchRoomHistories';
import { getRoomLastMessage } from '@/src/services/im/rocketChat';
import { customMsgPreview } from '@/src/features/message/messageUtils';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import {
  IM_HIDDEN_RIDS_KEY,
  MIN_LOAD_INTERVAL_MS,
  LOAD_RETRY_DELAYS_MS,
} from '@/src/features/message/messageConstants';
import {
  isSubscriptionSame,
  isLastMessageMapEqual,
  isRoomSettingsMapEqual,
  isMergedListSame,
  mergeListWithServerData,
  mergeLastMsgMap,
  shouldCacheLastMsg,
  buildLastMessageMapFromSubs,
  normalizeRoomSettings,
  sortSubscriptionsByLastActivity,
} from '@/src/features/message/messageUtils';
import { loadNotifyData } from './messageListLoadHelpers';
import { useHiddenRids } from './useHiddenRids';
import { useMessageListLazy } from './useMessageListLazy';

/** 合并写入 lastMsg 缓存：保留之前 supplementLastMessageLazy 积累的数据，不被空值覆盖 */
async function mergeSaveCachedLastMsg(
  incoming: Record<string, { msg: string; ts?: string }>
): Promise<void> {
  const existing = await getCachedLastMsg();
  const merged = existing ? mergeLastMsgMap(existing, incoming) : incoming;
  await setCachedLastMsg(merged);
}

/** 从内存缓存或 API 补齐 lastMessageMap 中为空的条目 */
function supplementEmptyPreviews(
  subs: RcSubscription[],
  currentMap: Record<string, { msg: string; ts?: string }>,
  t: (key: string) => string,
  setLastMessageMap: React.Dispatch<React.SetStateAction<Record<string, { msg: string; ts?: string }>>>
): void {
  const emptyRids = subs.filter((s) => {
    const entry = currentMap[s.rid];
    return !entry?.msg?.trim();
  });
  if (emptyRids.length === 0) return;

  // 延迟执行，给 prefetchRoomHistories 时间填充内存缓存
  setTimeout(() => {
    const updates: Record<string, { msg: string; ts?: string }> = {};

    // 第一轮：从内存缓存补齐
    const needApi: RcSubscription[] = [];
    for (const sub of emptyRids) {
      const roomType = sub.t || 'd';
      const cached = getRoomMessagesMemory(sub.rid, roomType);
      if (cached && cached.length > 0) {
        const fm = cached[0] as unknown as Record<string, unknown>;
        let text = customMsgPreview(fm.t as string | undefined, t);
        if (!text) text = ((fm.msg ?? fm.message ?? fm.text ?? '') as string).trim();
        if (!text) {
          const atts = fm.attachments as Array<Record<string, unknown>> | undefined;
          if (Array.isArray(atts) && atts.length > 0) {
            const a = atts[0];
            if (a?.image_url || a?.image_type) text = t('im.imageLabel');
            else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
            else if (a?.title_link || a?.title || fm.file) text = t('im.fileLabel');
            else text = t('im.attachmentLabel');
          }
        }
        if (text) {
          updates[sub.rid] = { msg: text, ts: fm.ts as string | undefined };
        } else {
          needApi.push(sub);
        }
      } else {
        needApi.push(sub);
      }
    }

    // 立即应用内存缓存的结果
    if (Object.keys(updates).length > 0) {
      setLastMessageMap((prev) => {
        const next = { ...prev, ...updates };
        mergeSaveCachedLastMsg(next);
        return next;
      });
    }

    // 第二轮：对仍然为空的房间发 API 请求
    for (const sub of needApi) {
      const rid = sub.rid;
      const roomType = sub.t || 'd';
      getRoomLastMessage(rid, roomType).then((msg) => {
        if (!msg) return;
        let text = customMsgPreview(msg.t, t);
        if (!text) text = (msg.msg ?? '').trim();
        if (!text && msg.attachments?.length) {
          const a = msg.attachments[0];
          if (a?.image_url || a?.image_type) text = t('im.imageLabel');
          else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
          else if (a?.title_link || a?.title || msg.file) text = t('im.fileLabel');
          else text = t('im.attachmentLabel');
        }
        if (text) {
          setLastMessageMap((prev) => {
            const next = { ...prev, [rid]: { msg: text, ts: msg.ts } };
            mergeSaveCachedLastMsg(next);
            return next;
          });
        }
      }).catch(() => {});
    }
  }, 500);
}

export function useMessageList(t: (key: string) => string) {
  const { client, isConnected } = useRcRealtime();
  const { hiddenRids, setHiddenRids, unhideRoomsWithContent } = useHiddenRids(t);

  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());
  const lastLoadTsRef = useRef(0);
  const recalledRidsRef = useRef<Set<string>>(new Set());
  const loadRetryCountRef = useRef(0);
  const loadRetryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFocusedRef = useRef(true);
  const refreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFocusLoadTsRef = useRef(0);
  const FOCUS_LOAD_DEBOUNCE_MS = 800;
  const listRef = useRef<RcSubscription[]>([]);
  const lastMessageMapRef = useRef<Record<string, { msg: string; ts?: string }>>({});

  const [list, setList] = useState<RcSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [rcUnavailable, setRcUnavailable] = useState(false);
  const [groupDisplayNames, setGroupDisplayNames] = useState<Record<string, string>>({});
  const [lastMessageMap, setLastMessageMap] = useState<Record<string, { msg: string; ts?: string }>>({});
  const [groupAvatarListMap, setGroupAvatarListMap] = useState<
    Record<string, Array<{ uri?: string; letter: string }>>
  >({});
  const [roomSettingsMap, setRoomSettingsMap] = useState<
    Record<string, { mute?: boolean; pin?: boolean }>
  >({});
  const [notifyLatestTime, setNotifyLatestTime] = useState<string>('');
  const [notifyUnreadCount, setNotifyUnreadCount] = useState(0);
  const [hasUnreadNotify, setHasUnreadNotify] = useState(false);
  const [draftMap, setDraftMap] = useState<DraftMap>({});
  const [recentSentMap, setRecentSentMap] = useState<RecentSentMap>({});

  // 保持 ref 与 state 同步，供 supplementEmptyPreviews 读取最新值
  listRef.current = list;
  lastMessageMapRef.current = lastMessageMap;

  const mergeRecalledIntoLastMsg = useCallback(
    (map: Record<string, { msg: string; ts?: string }>) => {
      const r = recalledRidsRef.current;
      if (r.size === 0) return map;
      const next = { ...map };
      for (const rid of r) next[rid] = { msg: t('im.recallMessage') };
      return next;
    },
    [t]
  );

  const loadUserMap = useCallback(async () => {
    try {
      const users = await getSimpleUserList();
      const map = new Map<number, SystemUserVO>();
      users.forEach((u) => map.set(u.id, u));
      userMapRef.current = map;
    } catch {
      // ignore
    }
  }, []);

  const load = useCallback(
    async (forceRefresh = false) => {
      const now = Date.now();
      const shouldThrottle = !forceRefresh && now - lastLoadTsRef.current < MIN_LOAD_INTERVAL_MS;
      let hasCache = false;

      try {
        const token = await getRcToken();
        if (!token) {
          const retryIndex = loadRetryCountRef.current;
          if (retryIndex < LOAD_RETRY_DELAYS_MS.length) {
            const delay = LOAD_RETRY_DELAYS_MS[retryIndex];
            loadRetryCountRef.current = retryIndex + 1;
            setLoading(true);
            setRefreshing(false);
            loadRetryTimeoutRef.current = setTimeout(() => {
              loadRetryTimeoutRef.current = null;
              load(forceRefresh);
            }, delay);
            return;
          }
          loadRetryCountRef.current = 0;
          setRcUnavailable(true);
          setList([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        loadRetryCountRef.current = 0;
        setRcUnavailable(false);
        if (userMapRef.current.size === 0) await loadUserMap();

        try {
          const serverHidden = await getHiddenRoomIds();
          if (serverHidden && Array.isArray(serverHidden) && serverHidden.length >= 0) {
            setHiddenRids(new Set(serverHidden));
            await AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(serverHidden));
          }
        } catch {
          // ignore
        }

        const [cachedList, cachedLastMsg, cachedAvatars, cachedSettings, cachedGroupNames] =
          await Promise.all([
            getCachedList(),
            getCachedLastMsg(),
            getCachedGroupAvatars(),
            getCachedRoomSettings(),
            getCachedGroupDisplayNames(),
          ]);
        hasCache = !!(cachedList && cachedList.length > 0);
        if (hasCache && cachedList) {
          setList(cachedList);
          const lastMsg =
            cachedLastMsg ?? buildLastMessageMapFromSubs(cachedList, t);
          setLastMessageMap(mergeRecalledIntoLastMsg(lastMsg));
          if (cachedAvatars) setGroupAvatarListMap(cachedAvatars);
          if (cachedSettings) setRoomSettingsMap(cachedSettings);
          if (cachedGroupNames) setGroupDisplayNames(cachedGroupNames);
          setLoading(false);
        }

        if (shouldThrottle && hasCache) {
          setRefreshing(false);
          setSyncing(false);
          if (cachedList?.length) prefetchRoomHistories(cachedList);
          return;
        }

        if (!hasCache) setLoading(true);
        if (hasCache) setSyncing(true);
        lastLoadTsRef.current = now;

        const init = await getImInit();
        if (init?.token && init?.subscriptions) {
          updateTokenFromInit(init);
          const data = init.subscriptions.filter((s) => s.rid && s.name);
          setList((prev) => mergeListWithServerData(prev, data));
          unhideRoomsWithContent(data);
          const normalized = normalizeRoomSettings(
            init.roomSettings as Record<string, unknown> | undefined,
            undefined,
            await getRoomSettingsOverrides().catch(() => undefined)
          );
          setRoomSettingsMap(normalized);
          setCachedRoomSettings(normalized);
          setGroupDisplayNames(init.groupDisplayNames ?? {});
          setCachedGroupDisplayNames(init.groupDisplayNames ?? {});
          const lastMsgMap = buildLastMessageMapFromSubs(data, t);
          const merged = mergeRecalledIntoLastMsg(lastMsgMap);
          setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
          setCachedList(data);
          if (shouldCacheLastMsg(merged, data.length)) mergeSaveCachedLastMsg(merged);
          clearRecentSentIfSynced(data.map((s) => s.rid), merged);
          prefetchRoomHistories(data);
        } else {
          const token2 = await getRcToken();
          if (!token2) {
            setRcUnavailable(true);
            setList([]);
            setLoading(false);
            setRefreshing(false);
            return;
          }
          const data = await getSubscriptions();
          setList((prev) => mergeListWithServerData(prev, data));
          unhideRoomsWithContent(data);
          const roomIds = data.map((s) => s.rid);
          const [batch, overrides] = await Promise.all([
            getBatchUserSettings(roomIds),
            getRoomSettingsOverrides(),
          ]).catch(() => [undefined, undefined]);
          const normalized = normalizeRoomSettings(
            undefined,
            batch as Record<string, unknown> | undefined,
            overrides as Record<string, unknown> | undefined
          );
          setRoomSettingsMap(normalized);
          setCachedRoomSettings(normalized);
          const groupRids = data.filter((s) => s.t === 'p' || s.t === 'c').map((s) => s.rid);
          const groupDisplayNamesMap =
            groupRids.length > 0 ? await getGroupDisplayNames(groupRids) : {};
          setGroupDisplayNames(groupDisplayNamesMap);
          setCachedGroupDisplayNames(groupDisplayNamesMap);
          const lastMsgMap = buildLastMessageMapFromSubs(data, t);
          const merged = mergeRecalledIntoLastMsg(lastMsgMap);
          setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
          setCachedList(data);
          if (shouldCacheLastMsg(merged, data.length)) mergeSaveCachedLastMsg(merged);
          clearRecentSentIfSynced(data.map((s) => s.rid), merged);
          prefetchRoomHistories(data);
        }

        const notify = await loadNotifyData(t);
        setNotifyUnreadCount((prev) => (prev === notify.count ? prev : notify.count));
        setHasUnreadNotify((prev) => (prev === notify.hasUnread ? prev : notify.hasUnread));
        setNotifyLatestTime((prev) => (prev === notify.latestTime ? prev : notify.latestTime));
      } catch {
        if (!hasCache) setList([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setSyncing(false);
        // 补齐空预览：load 完成后，对 lastMessageMap 中仍为空的房间从缓存或 API 补齐
        if (listRef.current.length > 0) {
          supplementEmptyPreviews(listRef.current, lastMessageMapRef.current, t, setLastMessageMap);
        }
      }
    },
    [loadUserMap, mergeRecalledIntoLastMsg, setHiddenRids, t, unhideRoomsWithContent]
  );

  const applyRecalledRids = useCallback(
    (rids: string[]) => {
      if (rids.length === 0) return;
      for (const rid of rids) recalledRidsRef.current.add(rid);
      setLastMessageMap((prev) => {
        const next = { ...prev };
        for (const rid of rids) next[rid] = { msg: t('im.recallMessage') };
        return next;
      });
      setRecentSentMap((prev) => {
        const next = { ...prev };
        for (const rid of rids) delete next[rid];
        return next;
      });
      const { clearRecentSent } = require('@/src/utils/imRecentSent');
      rids.forEach((rid) => clearRecentSent(rid));
    },
    [t]
  );

  const refreshSubscriptionsOnly = useCallback(() => {
    if (!isFocusedRef.current) return;
    if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
    refreshDebounceRef.current = setTimeout(async () => {
      refreshDebounceRef.current = null;
      if (!isFocusedRef.current) return;
      try {
        const data = await getSubscriptions(true);
        if (!isFocusedRef.current || !Array.isArray(data) || data.length === 0) return;
        const lastMsgMap = buildLastMessageMapFromSubs(data, t);
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setList((prev) => {
          const newMap = new Map(data.map((s) => [s.rid, s]));
          const result: RcSubscription[] = [];
          for (const item of prev) {
            const next = newMap.get(item.rid);
            if (next) {
              result.push(isSubscriptionSame(item, next) ? item : next);
              newMap.delete(item.rid);
            }
          }
          for (const s of newMap.values()) result.push(s);
          const next = sortSubscriptionsByLastActivity(result);
          return isMergedListSame(prev, next) ? prev : next;
        });
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) mergeSaveCachedLastMsg(merged);
        clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        prefetchRoomHistories(data);
        unhideRoomsWithContent(data);
      } catch {
        // ignore
      }
    }, 300);
  }, [mergeRecalledIntoLastMsg, t, unhideRoomsWithContent]);

  /** 静默刷新：有列表时切回 tab 只做增量合并，不触 loading、不整表闪动 */
  const silentRefresh = useCallback(async () => {
    if (!isFocusedRef.current) return;
    try {
      const token = await getRcToken();
      if (!token) return;
      const init = await getImInit();
      if (init?.token && init?.subscriptions) {
        updateTokenFromInit(init);
        const data = init.subscriptions.filter((s) => s.rid && s.name);
        setList((prev) => {
          const next = mergeListWithServerData(prev, data);
          return isMergedListSame(prev, next) ? prev : next;
        });
        unhideRoomsWithContent(data);
        const normalized = normalizeRoomSettings(
          init.roomSettings as Record<string, unknown> | undefined,
          undefined,
          await getRoomSettingsOverrides().catch(() => undefined)
        );
        setRoomSettingsMap((prev) =>
          isRoomSettingsMapEqual(prev, normalized) ? prev : normalized
        );
        setCachedRoomSettings(normalized);
        const nextGroupNames = init.groupDisplayNames ?? {};
        setGroupDisplayNames((prev) => {
          if (
            Object.keys(prev).length === Object.keys(nextGroupNames).length &&
            Object.keys(nextGroupNames).every((k) => prev[k] === nextGroupNames[k])
          )
            return prev;
          return nextGroupNames;
        });
        setCachedGroupDisplayNames(nextGroupNames);
        const lastMsgMap = buildLastMessageMapFromSubs(data, t);
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) mergeSaveCachedLastMsg(merged);
        clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        prefetchRoomHistories(data);
      } else {
        const data = await getSubscriptions(true);
        if (!Array.isArray(data) || data.length === 0) return;
        setList((prev) => {
          const next = mergeListWithServerData(prev, data);
          return isMergedListSame(prev, next) ? prev : next;
        });
        unhideRoomsWithContent(data);
        const roomIds = data.map((s) => s.rid);
        const [batch, overrides] = await Promise.all([
          getBatchUserSettings(roomIds),
          getRoomSettingsOverrides(),
        ]).catch(() => [undefined, undefined]);
        const normalized = normalizeRoomSettings(
          undefined,
          batch as Record<string, unknown> | undefined,
          overrides as Record<string, unknown> | undefined
        );
        setRoomSettingsMap((prev) =>
          isRoomSettingsMapEqual(prev, normalized) ? prev : normalized
        );
        setCachedRoomSettings(normalized);
        const groupRids = data.filter((s) => s.t === 'p' || s.t === 'c').map((s) => s.rid);
        const groupDisplayNamesMap =
          groupRids.length > 0 ? await getGroupDisplayNames(groupRids) : {};
        setGroupDisplayNames((prev) => {
          if (
            Object.keys(prev).length !== Object.keys(groupDisplayNamesMap).length ||
            Object.keys(groupDisplayNamesMap).some((k) => prev[k] !== groupDisplayNamesMap[k])
          )
            return groupDisplayNamesMap;
          return prev;
        });
        setCachedGroupDisplayNames(groupDisplayNamesMap);
        const lastMsgMap = buildLastMessageMapFromSubs(data, t);
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) mergeSaveCachedLastMsg(merged);
        clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        prefetchRoomHistories(data);
      }
      const notify = await loadNotifyData(t);
      setNotifyUnreadCount((prev) => (prev === notify.count ? prev : notify.count));
      setHasUnreadNotify((prev) => (prev === notify.hasUnread ? prev : notify.hasUnread));
      setNotifyLatestTime((prev) => (prev === notify.latestTime ? prev : notify.latestTime));
    } catch {
      // ignore
    }
  }, [
    t,
    mergeRecalledIntoLastMsg,
    unhideRoomsWithContent,
  ]);

  const lazy = useMessageListLazy({
    t,
    userMapRef,
    draftMap,
    recentSentMap,
    lastMessageMap,
    groupAvatarListMap,
    setLastMessageMap,
    setGroupAvatarListMap,
  });

  const loadRef = useRef(load);
  loadRef.current = load;
  const hasListRef = useRef(false);
  if (list.length > 0) hasListRef.current = true;
  else hasListRef.current = false;

  const isDraftMapEqual = useCallback((a: DraftMap, b: DraftMap) => {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => a[k] === b[k]);
  }, []);
  const isRecentSentMapEqual = useCallback(
    (a: RecentSentMap, b: RecentSentMap) => {
      const ka = Object.keys(a);
      const kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      return ka.every((k) => a[k]?.msg === b[k]?.msg && a[k]?.ts === b[k]?.ts);
    },
    []
  );

  useAppFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      const now = Date.now();
      const doFocusWork = async () => {
        if (now - lastFocusLoadTsRef.current < FOCUS_LOAD_DEBOUNCE_MS) return;
        lastFocusLoadTsRef.current = now;
        if (hasListRef.current) {
          await silentRefresh();
        } else {
          await loadRef.current(true);
        }
        applyRecalledRids(consumePendingRecalledRids());
      };
      doFocusWork();
      Promise.all([getDraftMap(), getRecentSentMap()]).then(([draft, recent]) => {
        if (!isFocusedRef.current) return;
        setDraftMap((prev) => (isDraftMapEqual(prev, draft) ? prev : draft));
        setRecentSentMap((prev) => (isRecentSentMapEqual(prev, recent) ? prev : recent));
      }).catch(() => {
        if (__DEV__) console.warn('[useMessageList] Failed to load drafts/recent sent');
      });
      return () => {
        isFocusedRef.current = false;
        if (loadRetryTimeoutRef.current) {
          clearTimeout(loadRetryTimeoutRef.current);
          loadRetryTimeoutRef.current = null;
        }
      };
    }, [applyRecalledRids, silentRefresh, isDraftMapEqual, isRecentSentMapEqual])
  );

  useEffect(() => {
    if (!isConnected) return;
    const unsub = client.subscribeUserSubscriptions(refreshSubscriptionsOnly);
    return () => {
      unsub();
      if (refreshDebounceRef.current) {
        clearTimeout(refreshDebounceRef.current);
        refreshDebounceRef.current = null;
      }
    };
  }, [refreshSubscriptionsOnly, isConnected, client]);

  useEffect(() => {
    const unsub = onMessageRecalled((rid) => applyRecalledRids([rid]));
    return unsub;
  }, [applyRecalledRids]);

  // 通话结束时即时刷新 recentSentMap，使消息列表立即显示"通話終了"
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('ImRecentSentChanged', () => {
      getRecentSentMap().then((recent) => {
        setRecentSentMap((prev) => (isRecentSentMapEqual(prev, recent) ? prev : recent));
      }).catch(() => {});
    });
    return () => sub.remove();
  }, [isRecentSentMapEqual]);

  return {
    list,
    setList,
    loading,
    refreshing,
    syncing,
    setRefreshing,
    load,
    rcUnavailable,
    groupDisplayNames,
    hiddenRids,
    setHiddenRids,
    lastMessageMap,
    groupAvatarListMap,
    roomSettingsMap,
    notifyLatestTime,
    notifyUnreadCount,
    hasUnreadNotify,
    draftMap,
    setDraftMap,
    recentSentMap,
    userMapRef,
    onViewableItemsChanged: lazy.onViewableItemsChanged,
    viewabilityConfig: lazy.viewabilityConfig,
  };
}
