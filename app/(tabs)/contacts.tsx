/**
 * 通讯录（参照企业微信）
 * - 顶部搜索栏：按姓名检索用户
 * - 平铺结构：部门 → 该部门下员工列表，逐部门展示
 * - 点击人员进入详情
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getSimpleUserList, getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';

interface DeptSection {
  deptId: number;
  deptName: string;
  users: SystemUserVO[];
}

/** 岗位 id → 名称，支持 number/string 两种 key（后端可能返回数字或字符串） */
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

export default function ContactsScreen() {
  const router = useRouter();
  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
      ]);
      setDepts(deptList);
      setPostMap(posts);
      // 分页接口含 postIds，后端每页最多 100 条，分页拉全量
      const list: SystemUserVO[] = [];
      let pageNo = 1;
      const pageSize = 100;
      while (true) {
        const res = await getUserPage({ pageNo, pageSize, status: 0 });
        const pageList = res?.list ?? [];
        list.push(...pageList.filter((u) => u.status === undefined || u.status === 0));
        if (pageList.length < pageSize) break;
        pageNo += 1;
      }
      setAllUsers(list);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert('提示', e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  /* ---- 按部门分组，并支持按姓名搜索 ---- */
  const sections: DeptSection[] = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    const filteredUsers = keyword
      ? allUsers.filter(
          (u) =>
            (u.nickname || '').toLowerCase().includes(keyword) ||
            (u.username || '').toLowerCase().includes(keyword)
        )
      : allUsers;

    const usersByDept = new Map<number, SystemUserVO[]>();
    filteredUsers.forEach((u) => {
      const deptId = u.deptId ?? 0;
      if (!usersByDept.has(deptId)) usersByDept.set(deptId, []);
      usersByDept.get(deptId)!.push(u);
    });

    const sortedDepts = [...depts].sort((a, b) => a.sort - b.sort);
    const deptIdSet = new Set(depts.map((d) => d.id));

    const result: DeptSection[] = sortedDepts
      .filter((d) => (usersByDept.get(d.id)?.length ?? 0) > 0)
      .map((d) => ({
        deptId: d.id,
        deptName: d.name,
        users: (usersByDept.get(d.id) ?? []).sort((a, b) =>
          (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
        ),
      }));

    const otherDeptIds = [...usersByDept.keys()].filter((id) => !deptIdSet.has(id));
    otherDeptIds.forEach((deptId) => {
      const list = usersByDept.get(deptId) ?? [];
      if (list.length > 0) {
        result.push({
          deptId,
          deptName: '未分配部门',
          users: list.sort((a, b) =>
            (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
          ),
        });
      }
    });

    return result;
  }, [depts, allUsers, searchKeyword]);

  const handleUserPress = (user: SystemUserVO) => {
    router.push(`/contact-detail/${user.id}`);
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return '员工';
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '员工';
  };

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* 搜索栏 */}
      <View style={styles.searchWrap}>
        <FontAwesome name="search" size={18} color={Theme.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="搜索姓名"
          placeholderTextColor={Theme.textPlaceholder}
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          returnKeyType="search"
        />
        {searchKeyword.length > 0 && (
          <Pressable onPress={() => setSearchKeyword('')} hitSlop={8}>
            <FontAwesome name="times-circle" size={18} color={Theme.textSecondary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {sections.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {searchKeyword.trim() ? '未找到匹配的联系人' : '暂无人员'}
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.deptId}>
              {/* 部门标题 */}
              <View style={styles.deptHeader}>
                <Text style={styles.deptName}>{section.deptName}</Text>
              </View>
              {/* 该部门下的员工 */}
              {section.users.map((u) => (
                <Pressable key={u.id} style={styles.userRow} onPress={() => handleUserPress(u)}>
                  {u.avatar ? (
                    <Image source={{ uri: u.avatar }} style={styles.userAvatar} />
                  ) : (
                    <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                      <Text style={styles.userAvatarText}>
                        {(u.nickname || u.username || '?')[0]}
                      </Text>
                    </View>
                  )}
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{u.nickname || u.username}</Text>
                    <Text style={styles.userMeta}>{getPostName(u.postIds)}</Text>
                  </View>
                  <FontAwesome name="angle-right" size={16} color={Theme.textSecondary} />
                </Pressable>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f5f5' },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(60) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: rpx(20),
    marginVertical: rpx(16),
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(14),
    borderRadius: rpx(8),
  },
  searchIcon: { marginRight: rpx(12) },
  searchInput: {
    flex: 1,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
  },
  deptHeader: {
    backgroundColor: '#eaeaea',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
  },
  deptName: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    fontWeight: '600',
  },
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
  emptyWrap: {
    paddingVertical: rpx(60),
    alignItems: 'center',
  },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
});
