/**
 * 发起群聊 — 通讯录风格：搜索栏 + 头像/姓名/岗位列表，多选成员建群
 * 调用 Rocket.Chat groups.create，创建后跳转群聊房间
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
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { IconFA } from '@/src/platform/IconFA';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import { createGroup } from '@/src/services/im/rocketChat';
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

function getPostName(postMap: Map<number | string, string>, postIds?: number[] | string[]): string {
  if (!postIds || postIds.length === 0) return '员工';
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '员工';
}

export default function CreateGroupScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { preselectedIds } = useAppLocalSearchParams<{ preselectedIds?: string }>();
  const [users, setUsers] = useState<SystemUserVO[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [groupName, setGroupName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [list, posts] = await Promise.all([getSimpleUserList(), loadPostsMap()]);
      setPostMap(posts);
      const myId = getUserId();
      const enabled = list.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId);
      setUsers(enabled);
      if (preselectedIds?.trim()) {
        const ids = preselectedIds
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !Number.isNaN(n));
        const valid = new Set(ids.filter((id) => enabled.some((u) => u.id === id)));
        if (valid.size > 0) setSelected(valid);
      }
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [preselectedIds]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = keyword
    ? users.filter((u) => (u.nickname || '').includes(keyword) || (u.username || '').includes(keyword))
    : users;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onCreate = useCallback(async () => {
    if (selected.size === 0) {
      Alert.alert('提示', '请至少选择一位成员');
      return;
    }
    setCreating(true);
    try {
      const name = groupName.trim() || undefined;
      const result = await createGroup(name ?? '群聊', Array.from(selected));
      if (result) {
        router.replace({
          pathname: '/im/room/[roomId]',
          params: { roomId: result.roomId, roomType: 'p', name: result.name },
        });
        return;
      }
      Alert.alert('创建失败', '群聊创建失败，请检查 IM 配置或稍后重试', [{ text: '确定' }]);
    } catch {
      Alert.alert('创建失败', '网络或服务异常，请稍后重试', [{ text: '确定' }]);
    } finally {
      setCreating(false);
    }
  }, [selected, groupName, router]);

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
        <Pressable onPress={() => router.back()} style={styles.backBtn} disabled={creating}>
          <Text style={styles.backText}>取消</Text>
        </Pressable>
        <Text style={styles.title}>选择成员</Text>
        <Pressable onPress={onCreate} style={styles.confirmBtn} disabled={creating || selected.size === 0}>
          {creating ? (
            <ActivityIndicator size="small" color={Theme.primaryBlue} />
          ) : (
            <Text style={[styles.confirmText, selected.size > 0 && styles.confirmTextActive]}>
              完成{selected.size > 0 ? `(${selected.size})` : ''}
            </Text>
          )}
        </Pressable>
      </View>
      <View style={styles.groupNameWrap}>
        <Text style={styles.groupNameLabel}>群名称</Text>
        <SafeTextInput
          style={styles.groupNameInput}
          placeholder="选填，默认「群聊」"
          placeholderTextColor={Theme.textPlaceholder}
          value={groupName}
          onChangeText={setGroupName}
          editable={!creating}
        />
      </View>
      <View style={styles.searchWrap}>
        <IconFA name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder="搜索成员"
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={setKeyword}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + rpx(60) }]}
        ListEmptyComponent={<Text style={styles.emptyText}>暂无成员</Text>}
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          const displayName = item.nickname || item.username || '未知';
          return (
            <Pressable style={styles.userRow} onPress={() => toggle(item.id)} disabled={creating}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
              ) : (
                <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                  <Text style={styles.userAvatarText}>{displayName[0]}</Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userMeta}>{getPostName(postMap, item.postIds)}</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  backBtn: { padding: 8 },
  backText: { fontSize: 16, color: Theme.textPrimary },
  title: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  confirmBtn: { padding: 8, minWidth: 56, alignItems: 'flex-end' },
  confirmText: { fontSize: 16, color: Theme.textPlaceholder },
  confirmTextActive: { color: Theme.primaryBlue },
  groupNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  groupNameLabel: { fontSize: 15, color: Theme.textPrimary, marginRight: 12, minWidth: 64 },
  groupNameInput: { flex: 1, fontSize: 16, color: Theme.textPrimary, padding: 0 },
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
  emptyText: { padding: 24, textAlign: 'center', color: Theme.textSecondary, fontSize: 15 },
});
