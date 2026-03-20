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
  patchSubscriptionSortFromCachedLastMsg,
  mergeLastMsgMap,
  shouldCacheLastMsg,
  buildLastMessageMapFromSubs,
  normalizeRoomSettings,
  sortSubscriptionsByLastActivity,
} from '@/src/features/message/messageUtils';
import {
  loadNotifyData,
  getEffectiveLastMessagePreview,
  getFirstVisibleMemoryMessageTs,
  syncHydrateLastMsgMapFromMemory,
} from './messageListLoadHelpers';
import {
  drainPendingListResort,
  clearPendingListResortForRid,
} from '@/src/utils/imPendingListResort';
import { getAllDeletedMsgMap, getDeletedMsgIds } from '@/src/utils/imDeletedMessages';
import { useHiddenRids } from './useHiddenRids';
import { useMessageListLazy } from './useMessageListLazy';

type LastMsgEntry = { msg: string; ts?: string };

/** 合并写入 lastMsg 缓存：保留之前 supplementLastMessageLazy 积累的数据，不被空值覆盖 */
async function mergeSaveCachedLastMsg(
  incoming: Record<string, LastMsgEntry>
): Promise<void> {
  const existing = await getCachedLastMsg();
  const merged = existing ? mergeLastMsgMap(existing, incoming) : incoming;
  await setCachedLastMsg(merged);
}

/** 从内存缓存或 API 补齐 lastMessageMap 中为空的条目 */
function supplementEmptyPreviews(
  subs: RcSubscription[],
  currentMap: Record<string, LastMsgEntry>,
  t: (key: string) => string,
  setLastMessageMap: React.Dispatch<React.SetStateAction<Record<string, { msg: string; ts?: string }>>>,
  timerRef?: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  delayMs = 500
): void {
  const emptyRids = subs.filter((s) => {
    const entry = currentMap[s.rid];
    return !entry?.msg?.trim();
  });
  if (emptyRids.length === 0) return;

  // 取消上一个未触发的定时器，避免重复调度
  if (timerRef?.current) {
    clearTimeout(timerRef.current);
    timerRef.current = null;
  }

  // 延迟执行，给 prefetchRoomHistories 时间填充内存缓存
  const timer = setTimeout(async () => {
    if (timerRef) timerRef.current = null;
    const deletedMap = await getAllDeletedMsgMap();
    const updates: Record<string, { msg: string; ts?: string }> = {};
    const needApi: RcSubscription[] = [];

    // 第一轮：从内存缓存补齐（跳过已删除消息，首条已删则遍历找下一条有效消息）
    for (const sub of emptyRids) {
      const roomType = sub.t || 'd';
      const cached = getRoomMessagesMemory(sub.rid, roomType);
      if (cached && cached.length > 0) {
        const deletedSet = deletedMap[sub.rid];
        let found = false;
        for (const m of cached) {
          const fm = m as unknown as Record<string, unknown>;
          const fmId = fm._id as string | undefined;
          if (fmId && deletedSet?.has(fmId)) continue;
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
            found = true;
            break;
          }
        }
        if (!found) needApi.push(sub);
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

    // 第二轮：对仍然为空的房间发 API（使用 getEffectiveLastMessagePreview 跳过已删首条，取上一条有效消息）
    for (const sub of needApi) {
      const rid = sub.rid;
      const roomType = sub.t || 'd';
      getEffectiveLastMessagePreview(rid, roomType, t).then((preview) => {
        if (preview?.msg?.trim()) {
          setLastMessageMap((prev) => {
            const next = { ...prev, [rid]: preview };
            mergeSaveCachedLastMsg(next);
            return next;
          });
        }
      }).catch(() => {});
    }
  }, delayMs);
  if (timerRef) timerRef.current = timer;
}

/**
 * 用内存缓存中更新的消息刷新 lastMessageMap 中已过期或被删除消息污染的条目。
 *
 * 关键改进：
 * - 使用 setLastMessageMap 的函数更新器读取最新 state，避免 ref 过时导致比较失效
 * - 对有本地删除记录的房间跳过时间戳比较，因为被删消息可能时间戳更新但不应显示
 */
function refreshPreviewsFromMemory(
  subs: RcSubscription[],
  _currentMap: Record<string, LastMsgEntry>,
  t: (key: string) => string,
  setLastMessageMap: React.Dispatch<React.SetStateAction<Record<string, LastMsgEntry>>>
): void {
  (async () => {
    const deletedMap = await getAllDeletedMsgMap();
    const candidates: Record<string, LastMsgEntry> = {};
    const roomsWithDeleted = new Set<string>();

    for (const sub of subs) {
      const rid = sub.rid;
      if (!rid) continue;
      const roomType = sub.t || 'd';
      const mem = getRoomMessagesMemory(rid, roomType);
      if (!mem?.length) continue;

      const deletedSet = deletedMap[rid];
      if (deletedSet && deletedSet.size > 0) roomsWithDeleted.add(rid);

      let chosen: (typeof mem)[0] | undefined;
      for (const m of mem) {
        const fm = m as unknown as Record<string, unknown>;
        if (fm._id && deletedSet?.has(fm._id as string)) continue;
        chosen = m;
        break;
      }
      if (!chosen) continue;

      const fm = chosen as unknown as Record<string, unknown>;
      const memTs = fm.ts as string | undefined;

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
        candidates[rid] = { msg: text, ts: memTs };
      }
    }

    if (Object.keys(candidates).length === 0) return;

    setLastMessageMap((prev) => {
      let changed = false;
      const next = { ...prev };

      for (const [rid, candidate] of Object.entries(candidates)) {
        const existing = prev[rid];

        if (!roomsWithDeleted.has(rid) && existing?.msg && existing.ts && candidate.ts) {
          const memTime = new Date(candidate.ts).getTime();
          const existTime = new Date(existing.ts).getTime();
          if (existTime >= memTime) continue;
        }

        if (candidate.msg !== existing?.msg) {
          next[rid] = candidate;
          changed = true;
        }
      }

      if (!changed) return prev;
      setCachedLastMsg(next).catch(() => {});
      return next;
    });
  })();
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
  const lastMessageMapRef = useRef<Record<string, LastMsgEntry>>({});
  const initialLoadDoneRef = useRef(false);
  const supplementTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [list, setList] = useState<RcSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const syncing = false;
  const [rcUnavailable, setRcUnavailable] = useState(false);
  const [groupDisplayNames, setGroupDisplayNames] = useState<Record<string, string>>({});
  const [lastMessageMap, setLastMessageMap] = useState<Record<string, LastMsgEntry>>({});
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
    (map: Record<string, LastMsgEntry>) => {
      const r = recalledRidsRef.current;
      if (r.size === 0) return map;
      const next = { ...map };
      for (const rid of r) next[rid] = { msg: t('im.recallMessage') };
      return next;
    },
    [t]
  );

  /**
   * 应用本地"已删除消息"规则：若服务端 lastMessage 即为本地删除的那条，
   * 则将该会话的预览文案清空，交给后续 supplementEmptyPreviews 从本地历史中
   * 选择下一条非删除消息或保持为空，达到“删除后列表不再展示该条内容”的效果。
   */
  const applyDeletedToLastMsg = useCallback(
    async (
      subs: RcSubscription[],
      baseMap: Record<string, LastMsgEntry>
    ): Promise<Record<string, LastMsgEntry>> => {
      if (subs.length === 0) return baseMap;
      const deletedMap = await getAllDeletedMsgMap();
      if (!deletedMap || Object.keys(deletedMap).length === 0) return baseMap;
      const next: Record<string, LastMsgEntry> = { ...baseMap };
      subs.forEach((s) => {
        const deletedSet = deletedMap[s.rid];
        if (!deletedSet || deletedSet.size === 0 || !next[s.rid]) return;
        // 有本地删除记录的房间，预览可能来自被删消息 → 清空，
        // 交给 supplementEmptyPreviews / refreshPreviewsFromMemory 从本地缓存补全正确内容
        next[s.rid] = { ...next[s.rid], msg: '' };
      });
      return next;
    },
    []
  );

  /** 合并服务端会话列表时，用缓存预览 ts + 本地删除记录修正排序字段（避免重载后又按错误时间排） */
  const getSubsMergeOpts = useCallback(async () => {
    const [clm, del] = await Promise.all([getCachedLastMsg(), getAllDeletedMsgMap()]);
    return {
      cachedLastMsg: (clm ?? {}) as Record<string, { msg: string; ts?: string }>,
      deletedRids: new Set(Object.keys(del ?? {})),
    };
  }, []);

  /**
   * 首帧体验优化：挂载时优先用缓存填充列表，避免冷启动时出现空白列表再整体刷新的闪动。
   *
   * 关键设计：
   * - 信任缓存数据（上一次会话已通过 setCachedLastMsg 写入正确的预览），不再 await applyDeletedToLastMsg
   *   以消除 await 打断 React 批处理造成的「列表先出现 → 预览/时间后填入」的视觉闪动。
   * - 所有 setState 在单次 await 之后同步调用，React 18 自动合并为一次渲染。
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cachedList, cachedLastMsg, cachedAvatars, cachedSettings, cachedGroupNames, cachedRecentSent] =
          await Promise.all([
            getCachedList(),
            getCachedLastMsg(),
            getCachedGroupAvatars(),
            getCachedRoomSettings(),
            getCachedGroupDisplayNames(),
            getRecentSentMap(),
          ]);
        if (cancelled) return;

        // 先同步计算最终值，不产生任何 await
        const sortedCached = cachedList?.length ? sortSubscriptionsByLastActivity(cachedList) : null;
        const finalLastMsg = sortedCached
          ? mergeRecalledIntoLastMsg(
              syncHydrateLastMsgMapFromMemory(
                sortedCached,
                cachedLastMsg ?? buildLastMessageMapFromSubs(cachedList!, t),
                t
              )
            )
          : null;

        // 所有 setState 同步执行 — React 18 合并为单次渲染，彻底避免中间态闪动
        if (cachedRecentSent && Object.keys(cachedRecentSent).length > 0) {
          setRecentSentMap((prev) =>
            Object.keys(prev).length === 0 ? cachedRecentSent : prev
          );
        }
        if (sortedCached && finalLastMsg) {
          setList((prev) => (prev.length === 0 ? sortedCached : prev));
          setLastMessageMap((prev) =>
            Object.keys(prev).length === 0 ? finalLastMsg : prev
          );
          if (cachedAvatars) {
            setGroupAvatarListMap((prev) =>
              Object.keys(prev).length === 0 ? cachedAvatars : prev
            );
          }
          if (cachedSettings) {
            setRoomSettingsMap((prev) =>
              Object.keys(prev).length === 0 ? cachedSettings : prev
            );
          }
          if (cachedGroupNames) {
            setGroupDisplayNames((prev) =>
              Object.keys(prev).length === 0 ? cachedGroupNames : prev
            );
          }
          setLoading(false);
          supplementEmptyPreviews(
            sortedCached,
            finalLastMsg,
            t,
            setLastMessageMap,
            supplementTimeoutRef,
            0
          );
        }
      } catch {
        // 缓存异常时静默忽略，由后续 load 兜底
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t, mergeRecalledIntoLastMsg]);

  // warmup 完成后用最新内存数据刷新预览；初始 load 期间跳过（load finally 会统一处理）
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('MemoryCacheWarmedUp', () => {
      if (!initialLoadDoneRef.current) return;
      const subs = listRef.current;
      if (subs.length === 0) return;
      supplementEmptyPreviews(subs, lastMessageMapRef.current, t, setLastMessageMap, supplementTimeoutRef);
      refreshPreviewsFromMemory(subs, lastMessageMapRef.current, t, setLastMessageMap);
    });
    return () => sub.remove();
  }, [t]);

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
          // 无 token 且重试结束：保持当前列表作为“离线快照”，避免整表闪烁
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

        // mount effect 已填充缓存 → 跳过冗余缓存读取，避免相同数据产生多余渲染
        const alreadyHasData = listRef.current.length > 0;
        if (alreadyHasData) {
          hasCache = true;
        } else {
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
            // 预先完成所有 await 计算，再同步执行 setState，避免 await 打断 React 批处理
            const sortedList = sortSubscriptionsByLastActivity(cachedList);
            const baseLastMsg =
              cachedLastMsg ?? buildLastMessageMapFromSubs(cachedList, t);
            const lastMsg = await applyDeletedToLastMsg(cachedList, baseLastMsg);
            const finalLastMsg = mergeRecalledIntoLastMsg(lastMsg);
            // 同步批量执行，React 18 合并为单次渲染
            setList(sortedList);
            setLastMessageMap(finalLastMsg);
            if (cachedAvatars) setGroupAvatarListMap(cachedAvatars);
            if (cachedSettings) setRoomSettingsMap(cachedSettings);
            if (cachedGroupNames) setGroupDisplayNames(cachedGroupNames);
            setLoading(false);
          }
        }

        if (shouldThrottle && hasCache) {
          setRefreshing(false);
          if (listRef.current.length > 0) prefetchRoomHistories(listRef.current);
          return;
        }

        if (!hasCache) setLoading(true);
        lastLoadTsRef.current = now;

        const init = await getImInit();
        if (init?.token && init?.subscriptions) {
          updateTokenFromInit(init);
          const data = init.subscriptions.filter((s) => s.rid && s.name);
          const mergeOpts = await getSubsMergeOpts();
          const mergedList = mergeListWithServerData([], data, mergeOpts);
          setList((prev) => {
            const next = mergeListWithServerData(prev, data, mergeOpts);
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
            ) return prev;
            return nextGroupNames;
          });
          setCachedGroupDisplayNames(nextGroupNames);
          const baseLastMsgMap = buildLastMessageMapFromSubs(data, t);
          const lastMsgMap = await applyDeletedToLastMsg(data, baseLastMsgMap);
          const merged = mergeRecalledIntoLastMsg(lastMsgMap);
          setLastMessageMap((prev) => {
            const next = mergeLastMsgMap(prev, merged);
            return isLastMessageMapEqual(prev, next) ? prev : next;
          });
          setCachedList(mergedList);
          if (shouldCacheLastMsg(merged, mergedList.length)) mergeSaveCachedLastMsg(merged);
          await clearRecentSentIfSynced(data.map((s) => s.rid), merged);
          DeviceEventEmitter.emit('ImRecentSentChanged');
          prefetchRoomHistories(data);
        } else {
          const token2 = await getRcToken();
          if (!token2) {
            setRcUnavailable(true);
            // 保留已有列表作为快照，避免频繁清空重建
            setLoading(false);
            setRefreshing(false);
            return;
          }
          const data = await getSubscriptions();
          const mergeOpts = await getSubsMergeOpts();
          const mergedList = mergeListWithServerData([], data, mergeOpts);
          setList((prev) => {
            const next = mergeListWithServerData(prev, data, mergeOpts);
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
              Object.keys(prev).length === Object.keys(groupDisplayNamesMap).length &&
              Object.keys(groupDisplayNamesMap).every((k) => prev[k] === groupDisplayNamesMap[k])
            ) return prev;
            return groupDisplayNamesMap;
          });
          setCachedGroupDisplayNames(groupDisplayNamesMap);
          const baseLastMsgMap = buildLastMessageMapFromSubs(data, t);
          const lastMsgMap = await applyDeletedToLastMsg(data, baseLastMsgMap);
          const merged = mergeRecalledIntoLastMsg(lastMsgMap);
          setLastMessageMap((prev) => {
            const next = mergeLastMsgMap(prev, merged);
            return isLastMessageMapEqual(prev, next) ? prev : next;
          });
          setCachedList(mergedList);
          if (shouldCacheLastMsg(merged, mergedList.length)) mergeSaveCachedLastMsg(merged);
          await clearRecentSentIfSynced(data.map((s) => s.rid), merged);
          DeviceEventEmitter.emit('ImRecentSentChanged');
          prefetchRoomHistories(data);
        }

        const notify = await loadNotifyData(t);
        setNotifyUnreadCount((prev) => (prev === notify.count ? prev : notify.count));
        setHasUnreadNotify((prev) => (prev === notify.hasUnread ? prev : notify.hasUnread));
        setNotifyLatestTime((prev) => (prev === notify.latestTime ? prev : notify.latestTime));
      } catch {
        // 后台异常：若已有列表或缓存，则保持当前 UI，不再清空重建
        if (!hasCache && listRef.current.length === 0) setList([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
        initialLoadDoneRef.current = true;
        if (listRef.current.length > 0) {
          supplementEmptyPreviews(listRef.current, lastMessageMapRef.current, t, setLastMessageMap, supplementTimeoutRef);
          refreshPreviewsFromMemory(listRef.current, lastMessageMapRef.current, t, setLastMessageMap);
        }
      }
    },
    [loadUserMap, mergeRecalledIntoLastMsg, setHiddenRids, t, unhideRoomsWithContent, getSubsMergeOpts]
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
        const mergeOpts = await getSubsMergeOpts();
        const baseLastMsgMap = buildLastMessageMapFromSubs(data, t);
        const lastMsgMap = await applyDeletedToLastMsg(data, baseLastMsgMap);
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
          const patched = patchSubscriptionSortFromCachedLastMsg(
            result,
            mergeOpts.cachedLastMsg,
            mergeOpts.deletedRids
          );
          const next = sortSubscriptionsByLastActivity(patched);
          return isMergedListSame(prev, next) ? prev : next;
        });
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        const mergedList = mergeListWithServerData([], data, mergeOpts);
        setCachedList(mergedList);
        if (shouldCacheLastMsg(merged, mergedList.length)) mergeSaveCachedLastMsg(merged);
        await clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        DeviceEventEmitter.emit('ImRecentSentChanged');
        prefetchRoomHistories(data);
        unhideRoomsWithContent(data);
        // 服务端 lastMessage 可能滞后，用内存缓存覆盖过期预览
        if (listRef.current.length > 0) {
          refreshPreviewsFromMemory(listRef.current, lastMessageMapRef.current, t, setLastMessageMap);
        }
      } catch {
        // ignore
      }
    }, 300);
  }, [mergeRecalledIntoLastMsg, t, unhideRoomsWithContent, getSubsMergeOpts]);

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
        const mergeOpts = await getSubsMergeOpts();
        const mergedListForCache = mergeListWithServerData([], data, mergeOpts);
        setList((prev) => {
          const next = mergeListWithServerData(prev, data, mergeOpts);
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
        const baseLastMsgMap = buildLastMessageMapFromSubs(data, t);
        const lastMsgMap = await applyDeletedToLastMsg(data, baseLastMsgMap);
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        setCachedList(mergedListForCache);
        if (shouldCacheLastMsg(merged, mergedListForCache.length)) mergeSaveCachedLastMsg(merged);
        await clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        DeviceEventEmitter.emit('ImRecentSentChanged');
        prefetchRoomHistories(data);
      } else {
        const data = await getSubscriptions(true);
        if (!Array.isArray(data) || data.length === 0) return;
        const mergeOpts = await getSubsMergeOpts();
        const mergedListForCache = mergeListWithServerData([], data, mergeOpts);
        setList((prev) => {
          const next = mergeListWithServerData(prev, data, mergeOpts);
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
        const baseLastMsgMap = buildLastMessageMapFromSubs(data, t);
        const lastMsgMap = await applyDeletedToLastMsg(data, baseLastMsgMap);
        const merged = mergeRecalledIntoLastMsg(lastMsgMap);
        setLastMessageMap((prev) => {
          const next = mergeLastMsgMap(prev, merged);
          return isLastMessageMapEqual(prev, next) ? prev : next;
        });
        setCachedList(mergedListForCache);
        if (shouldCacheLastMsg(merged, mergedListForCache.length)) mergeSaveCachedLastMsg(merged);
        await clearRecentSentIfSynced(data.map((s) => s.rid), merged);
        DeviceEventEmitter.emit('ImRecentSentChanged');
        prefetchRoomHistories(data);
      }
      const notify = await loadNotifyData(t);
      setNotifyUnreadCount((prev) => (prev === notify.count ? prev : notify.count));
      setHasUnreadNotify((prev) => (prev === notify.hasUnread ? prev : notify.hasUnread));
      setNotifyLatestTime((prev) => (prev === notify.latestTime ? prev : notify.latestTime));
    } catch {
      // ignore
    }
  }, [t, mergeRecalledIntoLastMsg, unhideRoomsWithContent, getSubsMergeOpts]);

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

  /** 本地删除后：同步 lastMessageMap、订阅项 ts/lastMessage.ts（避免仅用 item.ts 回退）、重排并写缓存 */
  const applyConversationOrderAfterDelete = useCallback(
    async (rid: string, roomType: string) => {
      try {
        const preview = await getEffectiveLastMessagePreview(rid, roomType, t);
        const mem = getRoomMessagesMemory(rid, roomType);
        const sortTs =
          preview?.ts ??
          getFirstVisibleMemoryMessageTs(rid, roomType) ??
          (mem && mem.length === 0 ? '1970-01-01T00:00:00.000Z' : undefined);

        if (preview?.msg?.trim()) {
          setLastMessageMap((prev) => {
            const next = { ...prev, [rid]: preview };
            setCachedLastMsg(next).catch(() => {});
            return next;
          });
        } else if (mem && mem.length === 0) {
          setLastMessageMap((prev) => {
            if (!prev[rid]) return prev;
            const next = { ...prev, [rid]: { msg: '', ts: sortTs } };
            setCachedLastMsg(next).catch(() => {});
            return next;
          });
        }

        if (sortTs) {
          setList((prev) => {
            if (!prev.some((s) => s.rid === rid)) return prev;
            const next = prev.map((s) =>
              s.rid === rid
                ? {
                    ...s,
                    ts: sortTs,
                    lastMessage: {
                      ...((s.lastMessage as object) ?? {}),
                      ts: sortTs,
                    },
                  }
                : s
            ) as typeof prev;
            const sorted = sortSubscriptionsByLastActivity(next);
            if (isMergedListSame(prev, sorted)) return prev;
            setCachedList(sorted);
            return sorted;
          });
        }
      } finally {
        clearPendingListResortForRid(rid);
      }
    },
    [t]
  );

  useAppFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      const now = Date.now();
      const doFocusWork = async () => {
        // 不受 FOCUS 节流影响：否则快速从聊天返回消息 Tab 时队列永远不消费（鸿蒙常见）
        const pend = drainPendingListResort();
        for (const p of pend) {
          await applyConversationOrderAfterDelete(p.rid, p.roomType);
        }

        if (now - lastFocusLoadTsRef.current < FOCUS_LOAD_DEBOUNCE_MS) return;
        lastFocusLoadTsRef.current = now;
        if (hasListRef.current) {
          await silentRefresh();
          // 服务端 lastMessage 可能尚未同步，用内存缓存中更新的消息覆盖过期预览
          if (listRef.current.length > 0) {
            refreshPreviewsFromMemory(listRef.current, lastMessageMapRef.current, t, setLastMessageMap);
          }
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
    }, [
      applyRecalledRids,
      silentRefresh,
      isDraftMapEqual,
      isRecentSentMapEqual,
      applyConversationOrderAfterDelete,
      t,
    ])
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

  /** 发消息/通话结束后：拉取 recentSent；若带 rid 则同步预览、排序并写会话缓存（返回列表立即生效） */
  const handleImRecentSentChanged = useCallback(
    (e?: { rid?: string } | null) => {
      getRecentSentMap()
        .then((recent) => {
          setRecentSentMap((prev) => (isRecentSentMapEqual(prev, recent) ? prev : recent));
          const rid = e && typeof e === 'object' ? e.rid : undefined;
          if (!rid) return;
          const ent = recent[rid];
          if (!ent?.msg?.trim()) return;
          const tsStr = ent.ts ?? new Date().toISOString();
          setLastMessageMap((prev) => {
            const next = { ...prev, [rid]: { msg: ent.msg, ts: tsStr } };
            setCachedLastMsg(next).catch(() => {});
            return next;
          });
          setList((prev) => {
            if (!prev.some((s) => s.rid === rid)) return prev;
            const patched = prev.map((s) =>
              s.rid === rid
                ? {
                    ...s,
                    ts: tsStr,
                    lastMessage: {
                      ...((s.lastMessage as object) ?? {}),
                      ts: tsStr,
                      msg: ent.msg,
                    },
                  }
                : s
            );
            const sorted = sortSubscriptionsByLastActivity(patched);
            if (isMergedListSame(prev, sorted)) return prev;
            setCachedList(sorted).catch(() => {});
            return sorted;
          });
        })
        .catch(() => {});
    },
    [isRecentSentMapEqual]
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('ImRecentSentChanged', handleImRecentSentChanged);
    return () => sub.remove();
  }, [handleImRecentSentChanged]);

  // 删除消息后立刻清空预览，再统一补预览 + 重排（含鸿蒙 focus 兜底队列）
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      'ImMessageDeleted',
      (e: { rid?: string; roomType?: string }) => {
        const rid = e?.rid;
        if (!rid) return;
        const roomType = e?.roomType || 'd';
        // 避免与 focus drain 对同一会话重复跑 apply
        clearPendingListResortForRid(rid);
        setLastMessageMap((prev) => {
          if (!prev[rid]) return prev;
          const next = { ...prev };
          next[rid] = { ...next[rid], msg: '' };
          return next;
        });
        void applyConversationOrderAfterDelete(rid, roomType);
      }
    );
    return () => sub.remove();
  }, [applyConversationOrderAfterDelete]);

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
