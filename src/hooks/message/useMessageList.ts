/**
 * 消息列表数据加载、刷新、实时更新
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { getRecentSentMap, clearRecentSentForRids } from '@/src/utils/imRecentSent';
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
} from '@/src/services/im/imCache';
import { prefetchRoomHistories } from '@/src/services/im/prefetchRoomHistories';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import {
  IM_HIDDEN_RIDS_KEY,
  MIN_LOAD_INTERVAL_MS,
  LOAD_RETRY_DELAYS_MS,
} from '@/src/features/message/messageConstants';
import {
  isSubscriptionSame,
  mergeLastMsgMap,
  shouldCacheLastMsg,
  buildLastMessageMapFromSubs,
  normalizeRoomSettings,
} from '@/src/features/message/messageUtils';
import { loadNotifyData } from './messageListLoadHelpers';
import { useHiddenRids } from './useHiddenRids';
import { useMessageListLazy } from './useMessageListLazy';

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

  const [list, setList] = useState<RcSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
  const [recentSentMap, setRecentSentMap] = useState<Record<string, { msg: string; ts: string }>>({});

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
          if (cachedList?.length) prefetchRoomHistories(cachedList);
          return;
        }

        if (!hasCache) setLoading(true);
        lastLoadTsRef.current = now;

        const init = await getImInit();
        if (init?.token && init?.subscriptions) {
          updateTokenFromInit(init);
          const data = init.subscriptions.filter((s) => s.rid && s.name);
          setList(data);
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
          if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
          clearRecentSentForRids(data.map((s) => s.rid));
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
          setList(data);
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
          if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
          clearRecentSentForRids(data.map((s) => s.rid));
          prefetchRoomHistories(data);
        }

        const notify = await loadNotifyData(t);
        setNotifyUnreadCount(notify.count);
        setHasUnreadNotify(notify.hasUnread);
        setNotifyLatestTime(notify.latestTime);
      } catch {
        if (!hasCache) setList([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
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
          return result;
        });
        setLastMessageMap((prev) => mergeLastMsgMap(prev, merged));
        setCachedList(data);
        if (shouldCacheLastMsg(merged, data.length)) setCachedLastMsg(merged);
        clearRecentSentForRids(data.map((s) => s.rid));
        prefetchRoomHistories(data);
        unhideRoomsWithContent(data);
      } catch {
        // ignore
      }
    }, 300);
  }, [mergeRecalledIntoLastMsg, t, unhideRoomsWithContent]);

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
  useAppFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      const now = Date.now();
      if (now - lastFocusLoadTsRef.current >= FOCUS_LOAD_DEBOUNCE_MS) {
        lastFocusLoadTsRef.current = now;
        loadRef.current(true).finally(() => {
          applyRecalledRids(consumePendingRecalledRids());
        });
      }
      const loadDrafts = () => getDraftMap().then(setDraftMap);
      loadDrafts();
      getRecentSentMap().then(setRecentSentMap);
      const timeout = setTimeout(() => {
        loadDrafts();
        getRecentSentMap().then(setRecentSentMap);
      }, 250);
      return () => {
        isFocusedRef.current = false;
        clearTimeout(timeout);
        if (loadRetryTimeoutRef.current) {
          clearTimeout(loadRetryTimeoutRef.current);
          loadRetryTimeoutRef.current = null;
        }
      };
    }, [applyRecalledRids])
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

  return {
    list,
    setList,
    loading,
    refreshing,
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
