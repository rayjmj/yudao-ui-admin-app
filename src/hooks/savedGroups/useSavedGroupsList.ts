/**
 * 已保存群聊列表：加载、刷新、搜索、头像懒加载
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  getSavedGroupRooms,
  getGroupDisplayNames,
  getGroupMembers,
  type RcSubscription,
} from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { isUnauthorizedError } from '@/src/services/api';

export function useSavedGroupsList() {
  const { t } = useTranslation();
  const [list, setList] = useState<RcSubscription[]>([]);
  const [groupDisplayNames, setGroupDisplayNames] = useState<Record<string, string>>({});
  const [groupAvatarListMap, setGroupAvatarListMap] = useState<
    Record<string, Array<{ uri?: string; letter: string }>>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [keyword, setKeyword] = useState('');
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());
  const loadingAvatarRidsRef = useRef<Set<string>>(new Set());
  const preloadedRef = useRef(false);

  const loadUserMap = useCallback(async () => {
    try {
      const users = await getSimpleUserList();
      const map = new Map<number, SystemUserVO>();
      users.forEach((u) => map.set(u.id, u));
      userMapRef.current = map;
    } catch {
      // 忽略
    }
  }, []);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        if (userMapRef.current.size === 0) await loadUserMap();
        const data = await getSavedGroupRooms();
        setList(data);
        const rids = data.map((s) => s.rid).filter(Boolean);
        if (rids.length > 0) {
          const names = await getGroupDisplayNames(rids);
          setGroupDisplayNames(names);
        } else {
          setGroupDisplayNames({});
        }
      } catch (e) {
        if (isUnauthorizedError(e)) return;
        Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [t, loadUserMap]
  );

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(() => load(true), [load]);

  const resolveGroupName = useCallback(
    (item: RcSubscription) =>
      groupDisplayNames[item.rid] || item.fname || item.name || item.rid,
    [groupDisplayNames]
  );

  const displayList = useMemo(() => {
    if (!keyword.trim()) return list;
    const k = keyword.trim().toLowerCase();
    return list.filter((item) => resolveGroupName(item).toLowerCase().includes(k));
  }, [list, keyword, resolveGroupName]);

  const loadGroupAvatarLazy = useCallback((rid: string, roomType?: 'p' | 'c') => {
    if (!rid) return;
    if (loadingAvatarRidsRef.current.has(rid)) return;
    if (groupAvatarListMap[rid]?.length) return;
    loadingAvatarRidsRef.current.add(rid);
    getGroupMembers(rid, roomType)
      .then((res) => {
        const members = (res?.members as Array<{ username?: string; name?: string }>) ?? [];
        const avatarList: Array<{ uri?: string; letter: string }> = [];
        for (let i = 0; i < Math.min(9, members.length); i++) {
          const m = members[i];
          const username = m?.username ?? m?.name ?? '';
          let uri: string | undefined;
          let letter = '?';
          if (username.startsWith('yu_')) {
            const id = parseInt(username.substring(3), 10);
            if (!isNaN(id)) {
              const user = userMapRef.current.get(id);
              if (user) {
                uri = user.avatar;
                letter = (user.nickname || user.username || username).charAt(0);
              }
            }
          }
          if (letter === '?') letter = (username || '?').charAt(0);
          avatarList.push({ uri, letter });
        }
        if (avatarList.length) {
          setGroupAvatarListMap((prev) => ({ ...prev, [rid]: avatarList }));
        }
      })
      .catch(() => {})
      .finally(() => loadingAvatarRidsRef.current.delete(rid));
  }, [groupAvatarListMap]);

  const loadGroupAvatarLazyRef = useRef(loadGroupAvatarLazy);
  loadGroupAvatarLazyRef.current = loadGroupAvatarLazy;

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: Array<{ item: RcSubscription }> }) => {
      viewableItems.forEach(({ item }) => {
        if (item.rid && (item.t === 'p' || item.t === 'c')) {
          loadGroupAvatarLazyRef.current(item.rid, item.t as 'p' | 'c');
        }
      });
    },
    []
  );

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 25,
    minimumViewTime: 100,
  }).current;

  useEffect(() => {
    if (list.length > 0 && !preloadedRef.current) {
      preloadedRef.current = true;
      list.slice(0, 10).forEach((item) => {
        if (item.rid && (item.t === 'p' || item.t === 'c')) {
          loadGroupAvatarLazy(item.rid, item.t as 'p' | 'c');
        }
      });
    }
    if (list.length === 0) preloadedRef.current = false;
  }, [list, loadGroupAvatarLazy]);

  return {
    list,
    displayList,
    groupDisplayNames,
    groupAvatarListMap,
    loading,
    refreshing,
    keyword,
    setKeyword,
    onRefresh,
    resolveGroupName,
    onViewableItemsChanged,
    viewabilityConfig,
  };
}
