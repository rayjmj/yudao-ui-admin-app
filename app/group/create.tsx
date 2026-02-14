/**
 * 发起群聊 — 选择成员创建群聊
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
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { isUnauthorizedError } from '@/src/services/api';

export default function CreateGroupScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<SystemUserVO[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSimpleUserList({ pageNo: 1, pageSize: 500, status: 0 });
      const list = (res?.list ?? []).filter((u) => u.status === undefined || u.status === 0);
      setUsers(list);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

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

  const onCreate = () => {
    if (selected.size === 0) {
      Alert.alert('提示', '请至少选择一位成员');
      return;
    }
    // 群聊创建逻辑：目前无 IM 后端，提示功能开发中
    Alert.alert('发起群聊', `已选择 ${selected.size} 位成员。群聊功能开发中，敬请期待。`, [
      { text: '确定', onPress: () => router.back() },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>取消</Text>
        </Pressable>
        <Text style={styles.title}>选择成员</Text>
        <Pressable onPress={onCreate} style={styles.confirmBtn}>
          <Text style={[styles.confirmText, selected.size > 0 && styles.confirmTextActive]}>
            完成{selected.size > 0 ? `(${selected.size})` : ''}
          </Text>
        </Pressable>
      </View>
      <View style={styles.searchWrap}>
        <FontAwesome name="search" size={16} color={Theme.textPlaceholder} style={styles.searchIcon} />
        <TextInput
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
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          return (
            <Pressable style={styles.item} onPress={() => toggle(item.id)}>
              <Text style={styles.itemName}>{item.nickname || item.username || '未知'}</Text>
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <FontAwesome name="check" size={12} color="#fff" />}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
    backgroundColor: Theme.bgWhite,
  },
  backBtn: { padding: 8 },
  backText: { fontSize: 16, color: Theme.textPrimary },
  title: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  confirmBtn: { padding: 8 },
  confirmText: { fontSize: 16, color: Theme.textPlaceholder },
  confirmTextActive: { color: Theme.primaryBlue },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    height: 40,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: Theme.textPrimary, padding: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(24),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  itemName: { fontSize: 16, color: Theme.textPrimary },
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
});
