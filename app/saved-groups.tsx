/**
 * 已保存的群聊 — 仅展示用户勾选「保存到通讯录」的群，从通讯录快速进群
 * 展示群名称（后端 group-display-names），群头像与消息列表一致（成员头像九宫格）
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import {
  getSavedGroupRooms,
  getGroupDisplayNames,
  getGroupMembers,
  getHiddenRoomIds,
  setHiddenRoomIds,
  type RcSubscription,
} from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { isUnauthorizedError } from '@/src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ACCENT = '#1890ff';
const IM_HIDDEN_RIDS_KEY = 'im_hidden_rids';
/** 占位与九宫格一致的中性灰，避免头像加载前后蓝→灰闪动 */
const AVATAR_PLACEHOLDER_BG = '#eeeeee';

export default function SavedGroupsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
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

  const load = useCallback(async (isRefresh = false) => {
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
  }, [t, loadUserMap]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(() => load(true), [load]);

  /** 重新从「已保存群聊」进入群时，若之前在消息列表中被设置为「不显示」，这里主动取消隐藏 */
  const ensureRoomUnhidden = useCallback(async (rid: string) => {
    if (!rid) return;
    try {
      // 1. 先同步服务端的隐藏列表
      const serverHidden = await getHiddenRoomIds();
      let list = Array.isArray(serverHidden) ? serverHidden : [];
      // 2. 再合并本地（避免服务端未开接口时仍然只依赖本地）
      const rawLocal = await AsyncStorage.getItem(IM_HIDDEN_RIDS_KEY);
      if (rawLocal) {
        try {
          const localArr = JSON.parse(rawLocal) as string[];
          if (Array.isArray(localArr)) {
            list = Array.from(new Set([...list, ...localArr]));
          }
        } catch {
          // ignore
        }
      }
      if (!list.includes(rid)) return;
      const next = list.filter((x) => x !== rid);
      await AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(next));
      // 服务端接口可能不存在，失败忽略即可
      setHiddenRoomIds(next).catch(() => {});
    } catch {
      // 忽略错误，不影响进群
    }
  }, []);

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

  const openRoom = useCallback(
    (item: RcSubscription) => {
      // 不等待取消隐藏完成，先触发，消息列表下次进入/刷新即可重新显示
      ensureRoomUnhidden(item.rid);
      router.push({
        pathname: '/im/room/[roomId]',
        params: {
          roomId: item.rid,
          roomType: item.t || 'p',
          name: resolveGroupName(item),
        },
      } as any);
    },
    [router, resolveGroupName, ensureRoomUnhidden]
  );

  /** 群头像懒加载：进入可视区时拉取成员并拼九宫格，与消息列表一致 */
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

  /** 引用稳定，否则 FlatList 会报 "Changing onViewableItemsChanged on the fly is not supported" */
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

  /** 首屏预加载前若干项头像，减少进入页面时的占位→九宫格闪动 */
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

  if (loading && list.length === 0) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <Pressable onPress={() => router.back()} style={styles.headerBack}>
            <IconIon name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Text style={styles.headerTitle}>{t('contacts.savedGroups')}</Text>
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Pressable onPress={() => router.back()} style={styles.headerBack}>
          <IconIon name="chevron-back" size={26} color="#000" />
        </Pressable>
        <Text style={styles.headerTitle}>{t('contacts.savedGroups')}</Text>
      </View>
      <View style={styles.searchWrap}>
        <IconIon name="search-outline" size={20} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('search.placeholder')}
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
      <FlatList
        data={displayList}
        keyExtractor={(item) => item.rid}
        ItemSeparatorComponent={() => <View style={styles.rowSeparator} />}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + rpx(24) }]}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} />
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {keyword.trim() ? t('search.noResult') : t('contacts.savedGroupsEmpty')}
            </Text>
            <Text style={styles.emptyHint}>
              {keyword.trim() ? '' : t('contacts.savedGroupsEmptyHint')}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const displayName = resolveGroupName(item);
          const avatarList = groupAvatarListMap[item.rid];
          const hasGrid = (avatarList?.length ?? 0) > 0;
          return (
            <Pressable style={styles.row} onPress={() => openRoom(item)}>
              <View style={styles.avatarWrap}>
                {hasGrid ? (
                  <View style={styles.groupAvatarGrid}>
                    {avatarList!.slice(0, 9).map((slot, idx) => (
                      <View key={idx} style={styles.groupAvatarSlot}>
                        {slot.uri ? (
                          <Image
                            source={{ uri: slot.uri }}
                            style={styles.groupAvatarSlotImg}
                          />
                        ) : (
                          <View style={styles.groupAvatarSlotLetter}>
                            <Text style={styles.groupAvatarSlotLetterText}>{slot.letter}</Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={[styles.avatarPlaceholder, { backgroundColor: AVATAR_PLACEHOLDER_BG }]}>
                    <Text style={styles.avatarPlaceholderLetter}>{(displayName || '?')[0]}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.rowName} numberOfLines={1}>
                {displayName}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  headerBack: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#000', textAlign: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    marginHorizontal: rpx(24),
    marginTop: rpx(12),
    marginBottom: rpx(8),
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(16),
    borderRadius: rpx(10),
  },
  searchIcon: { marginRight: rpx(10) },
  searchInput: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
  },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(120) },
  listContent: { paddingBottom: rpx(24) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(24),
  },
  rowSeparator: {
    height: 1,
    backgroundColor: '#eee',
    marginLeft: rpx(24) + rpx(72) + rpx(16),
    marginRight: rpx(24),
  },
  avatarWrap: {
    width: rpx(72),
    height: rpx(72),
    marginRight: rpx(16),
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderLetter: { fontSize: rpx(28), color: '#666', fontWeight: '600' },
  groupAvatarGrid: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: rpx(6),
    overflow: 'hidden',
    backgroundColor: '#eeeeee',
  },
  groupAvatarSlot: {
    width: '33.333%',
    height: '33.333%',
    padding: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotImg: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(2),
  },
  groupAvatarSlotLetter: {
    width: '100%',
    height: '100%',
    borderRadius: rpx(2),
    backgroundColor: '#d0d0d0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarSlotLetterText: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  rowName: {
    flex: 1,
    fontSize: rpx(30),
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  emptyWrap: {
    paddingVertical: rpx(80),
    alignItems: 'center',
    paddingHorizontal: rpx(48),
  },
  emptyText: { fontSize: rpx(30), color: Theme.textSecondary, marginBottom: rpx(12) },
  emptyHint: { fontSize: rpx(26), color: Theme.textPlaceholder, textAlign: 'center' },
});
