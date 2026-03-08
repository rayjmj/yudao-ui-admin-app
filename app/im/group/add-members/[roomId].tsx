/**
 * 添加群成员 — 通讯录风格：搜索栏 + 头像/姓名/岗位列表，多选邀请入群
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import { getGroupMembers, inviteToGroup } from '@/src/services/im/rocketChat';
import { getUserId } from '@/src/store/auth';
import { isUnauthorizedError } from '@/src/services/api';

async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}

function getPostName(
  postMap: Map<number | string, string>,
  postIds: number[] | string[] | undefined,
  employeeLabel: string
): string {
  if (!postIds || postIds.length === 0) return employeeLabel;
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? employeeLabel;
}

export default function AddGroupMembersScreen() {
  const { t } = useTranslation();
  const { roomId } = useAppLocalSearchParams<{ roomId: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [users, setUsers] = useState<SystemUserVO[]>([]);
  const [existingIds, setExistingIds] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());

  const load = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const [userList, membersRes, posts] = await Promise.all([
        getSimpleUserList(),
        getGroupMembers(roomId),
        loadPostsMap(),
      ]);
      setPostMap(posts);
      const rawMembers = (membersRes?.members as Array<{ username?: string; name?: string }>) ?? [];
      const ids = new Set<number>();
      rawMembers.forEach((m) => {
        const u = m.username || m.name || '';
        if (u.startsWith('yu_')) {
          const id = parseInt(u.slice(3), 10);
          if (!Number.isNaN(id)) ids.add(id);
        }
      });
      setExistingIds(ids);
      const myId = getUserId();
      const enabled = (userList || []).filter(
        (u) => (u.status === undefined || u.status === 0) && u.id !== myId && !ids.has(u.id)
      );
      setUsers(enabled);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = keyword
    ? users.filter(
        (u) =>
          (u.nickname || '').includes(keyword) ||
          (u.username || '').includes(keyword)
      )
    : users;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onConfirm = useCallback(async () => {
    if (!roomId || selected.size === 0) {
      if (selected.size === 0) Alert.alert(t('common.tip'), t('group.selectAtLeastOne'));
      return;
    }
    setInviting(true);
    try {
      const ok = await inviteToGroup(roomId, Array.from(selected));
      if (ok) {
        router.back();
        return;
      }
      Alert.alert(t('common.tip'), t('im.inviteFailed'));
    } catch {
      Alert.alert(t('common.tip'), t('im.inviteNetworkError'));
    } finally {
      setInviting(false);
    }
  }, [roomId, selected, router, t]);

  if (!roomId) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{t('im.missingGroupInfo')}</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Theme.primaryBlue} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} disabled={inviting}>
          <Text style={styles.backText}>{t('group.cancel')}</Text>
        </Pressable>
        <Text style={styles.title}>{t('im.addGroupMembers')}</Text>
        <Pressable
          onPress={onConfirm}
          style={styles.confirmBtn}
          disabled={inviting || selected.size === 0}
        >
          {inviting ? (
            <ActivityIndicator size="small" color={Theme.primaryBlue} />
          ) : (
            <Text style={[styles.confirmText, selected.size > 0 && styles.confirmTextActive]}>
              {selected.size > 0 ? t('im.confirmCount', { n: selected.size }) : t('common.confirm')}
            </Text>
          )}
        </Pressable>
      </View>
      <View style={styles.searchWrap}>
        <IconFA name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('group.searchMembers')}
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
        ListEmptyComponent={<Text style={styles.emptyText}>{t('im.noInvitableMembers')}</Text>}
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          const displayName = item.nickname || item.username || t('common.unknown');
          return (
            <Pressable style={styles.userRow} onPress={() => toggle(item.id)} disabled={inviting}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
              ) : (
                <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                  <Text style={styles.userAvatarText}>{String(displayName)[0]}</Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userMeta}>{getPostName(postMap, item.postIds, t('common.employee'))}</Text>
              </View>
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <IconFA name="check" size={12} color="#fff" />}
              </View>
            </Pressable>
          );
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#fff',
  },
  backBtn: { padding: 8 },
  backText: { fontSize: 16, color: Theme.textPrimary },
  title: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  confirmBtn: { padding: 8, minWidth: 56, alignItems: 'flex-end' },
  confirmText: { fontSize: 16, color: Theme.textPlaceholder },
  confirmTextActive: { color: Theme.primaryBlue },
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
  searchInput: { flex: 1, fontSize: 16, color: Theme.textPrimary, padding: 0 },
  listContent: { paddingBottom: rpx(60) },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  userAvatar: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(40),
    marginRight: rpx(20),
  },
  userAvatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontSize: rpx(32), color: '#fff', fontWeight: '600' },
  userInfo: { flex: 1 },
  userName: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '500',
    marginBottom: rpx(4),
  },
  userMeta: { fontSize: rpx(24), color: Theme.textSecondary },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Theme.primaryBlue,
    borderColor: Theme.primaryBlue,
  },
  emptyText: { padding: 24, textAlign: 'center', color: Theme.textSecondary },
});
