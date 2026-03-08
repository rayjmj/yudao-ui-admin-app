/**
 * 群成员检索 — 在群信息页点击右上角搜索进入，按昵称/用户名筛选群成员
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { getGroupMembers } from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';

type MemberItem = { _id: string; username?: string; name?: string };

function getDisplayName(m: MemberItem, userMap: Map<number, SystemUserVO>, unknownLabel: string): string {
  const u = m.username || m.name || '';
  if (u.startsWith('yu_')) {
    const id = parseInt(u.slice(3), 10);
    if (!Number.isNaN(id)) {
      const user = userMap.get(id);
      if (user) return user.nickname || user.username || u;
    }
  }
  return m.name || m.username || unknownLabel;
}

function getAvatar(m: MemberItem, userMap: Map<number, SystemUserVO>): string | undefined {
  const u = m.username || m.name || '';
  if (u.startsWith('yu_')) {
    const id = parseInt(u.slice(3), 10);
    if (!Number.isNaN(id)) return userMap.get(id)?.avatar;
  }
  return undefined;
}

export default function GroupSearchMembersScreen() {
  const { t } = useTranslation();
  const { roomId } = useAppLocalSearchParams<{ roomId: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());
  const unknownLabel = t('common.unknown');

  useEffect(() => {
    getSimpleUserList().then((list) => {
      const map = new Map<number, SystemUserVO>();
      list.forEach((u) => map.set(u.id, u));
      userMapRef.current = map;
    });
  }, []);

  useEffect(() => {
    if (!roomId) return;
    setLoading(true);
    getGroupMembers(roomId)
      .then((res) => {
        const raw = (res?.members as Array<{ _id?: string; username?: string; name?: string }>) ?? [];
        setMembers(raw.map((m) => ({ _id: m._id ?? '', username: m.username, name: m.name })));
      })
      .catch(() => setMembers([]))
      .finally(() => setLoading(false));
  }, [roomId]);

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    if (!k) return members;
    const map = userMapRef.current;
    return members.filter((m) => {
      const name = getDisplayName(m, map, unknownLabel).toLowerCase();
      const u = (m.username || m.name || '').toLowerCase();
      return name.includes(k) || u.includes(k);
    });
  }, [members, keyword, unknownLabel]);

  const renderItem = useCallback(
    ({ item }: { item: MemberItem }) => {
      const displayName = getDisplayName(item, userMapRef.current, unknownLabel);
      const avatar = getAvatar(item, userMapRef.current);
      const rcUser = item.username || item.name || '';
      const yudaoId = rcUser.startsWith('yu_') ? parseInt(rcUser.slice(3), 10) : null;
      const canGoProfile = typeof yudaoId === 'number' && !Number.isNaN(yudaoId);

      const row = (
        <View style={styles.row}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarLetter}>{displayName[0] || '?'}</Text>
            </View>
          )}
          <Text style={styles.name}>{displayName}</Text>
        </View>
      );

      if (canGoProfile) {
        return (
          <Pressable onPress={() => router.push(`/contact-detail/${yudaoId}`)} style={styles.rowWrap}>
            {row}
          </Pressable>
        );
      }
      return <View style={styles.rowWrap}>{row}</View>;
    },
    [router, unknownLabel]
  );

  if (!roomId) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <IconIon name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Text style={styles.headerTitle}>{t('im.searchGroupMembers')}</Text>
        </View>
        <Text style={styles.errorText}>{t('im.missingGroupInfo')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <IconIon name="chevron-back" size={26} color="#000" />
        </Pressable>
        <Text style={styles.headerTitle}>{t('im.searchGroupMembers')}</Text>
      </View>

      <View style={styles.searchWrap}>
        <IconIon name="search" size={18} color="#999" style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('im.searchMemberPlaceholder')}
          placeholderTextColor="#999"
          value={keyword}
          onChangeText={setKeyword}
          autoFocus={resolveAutoFocus(true)}
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primaryBlue} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item._id}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{keyword.trim() ? t('im.noMemberMatch') : t('group.emptyMembers')}</Text>
          }
          renderItem={renderItem}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#000', textAlign: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    height: 40,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: '#000', padding: 0 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary, textAlign: 'center', marginTop: 24 },
  listContent: { paddingHorizontal: 16 },
  rowWrap: { backgroundColor: '#fff', marginBottom: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(24),
  },
  avatar: { width: 44, height: 44, borderRadius: 6 },
  avatarPlaceholder: {
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: { color: '#666', fontSize: 18, fontWeight: '600' },
  name: { fontSize: 16, color: '#333', marginLeft: 12 },
  emptyText: { padding: 24, textAlign: 'center', color: Theme.textPlaceholder, fontSize: 14 },
});
