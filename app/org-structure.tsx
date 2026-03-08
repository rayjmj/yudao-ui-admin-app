/**
 * 组织架构：按部门树展示，每部门下展示该部门人员
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { getSimpleDeptList, buildDeptTree, type DeptTreeNode } from '@/src/services/dept';
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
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
  if (!postIds || postIds.length === 0) return ''; // caller should pass t('common.employee') when empty
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '';
}

export default function OrgStructureScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [tree, setTree] = useState<DeptTreeNode[]>([]);
  const [usersByDept, setUsersByDept] = useState<Record<number, SystemUserVO[]>>({});
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
      ]);
      setPostMap(posts);
      const roots = buildDeptTree(deptList);
      setTree(roots);

      // 拉取全部启用用户，按 deptId 分组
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
      const byDept: Record<number, SystemUserVO[]> = {};
      list.forEach((u) => {
        const id = u.deptId ?? 0;
        if (!byDept[id]) byDept[id] = [];
        byDept[id].push(u);
      });
      setUsersByDept(byDept);
      // 默认全部收缩
      setExpanded(new Set());
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('contacts.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /** 递归计算部门及所有子部门的总人数 */
  const getDeptTotalCount = (node: DeptTreeNode): number => {
    const direct = (usersByDept[node.id] ?? []).length;
    const childTotal = node.children.reduce((sum, child) => sum + getDeptTotalCount(child), 0);
    return direct + childTotal;
  };

  const renderDept = (node: DeptTreeNode, depth: number) => {
    const isExpanded = expanded.has(node.id);
    const hasChildren = node.children.length > 0;
    const users = usersByDept[node.id] ?? [];
    const hasUsers = users.length > 0;
    const showExpand = hasChildren || hasUsers;
    const totalCount = getDeptTotalCount(node);

    return (
      <View key={node.id} style={styles.deptBlock}>
        <Pressable
          style={[styles.deptRow, { paddingLeft: rpx(24) + depth * rpx(32) }]}
          onPress={() => showExpand && toggle(node.id)}
        >
          {showExpand ? (
            <IconIon
              name={isExpanded ? 'chevron-down' : 'chevron-forward'}
              size={rpx(24)}
              color={Theme.textPlaceholder}
              style={styles.deptChevron}
            />
          ) : (
            <View style={styles.deptChevronPlaceholder} />
          )}
          <View style={styles.deptIconWrapColored}>
            <IconFA name="sitemap" size={rpx(40)} color="#7B68EE" />
          </View>
          <Text style={styles.deptName} numberOfLines={1}>{node.name}</Text>
          {totalCount > 0 && (
            <Text style={styles.deptCount}>{t('contacts.countPeople', { n: totalCount })}</Text>
          )}
        </Pressable>
        {isExpanded && hasUsers && (
          <View style={[styles.userList, { marginLeft: rpx(24) + depth * rpx(32) + rpx(32) }]}>
            {users
              .sort((a, b) => (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans'))
              .map((u) => (
                <Pressable
                  key={u.id}
                  style={[styles.userRow, { paddingLeft: rpx(36) }]}
                  onPress={() => router.push(`/contact-detail/${u.id}`)}
                >
                  {u.avatar ? (
                    <Image source={{ uri: u.avatar }} style={styles.userAvatar} />
                  ) : (
                    <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                      <Text style={styles.userAvatarText}>
                        {(u.nickname || u.username || '?').charAt(0)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{u.nickname || u.username}</Text>
                    <Text style={styles.userMeta}>{getPostName(postMap, u.postIds) || t('common.employee')}</Text>
                  </View>
                  <IconIon name="chevron-forward" size={rpx(20)} color={Theme.textPlaceholder} />
                </Pressable>
              ))}
          </View>
        )}
        {isExpanded && node.children.map((child) => renderDept(child, depth + 1))}
      </View>
    );
  };

  const customHeader = (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.headerInner}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backBtn}
        >
          <Text style={styles.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('contacts.orgStructure')}</Text>
        <View style={styles.backBtn} />
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.page}>
        {customHeader}
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {customHeader}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tree.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>{t('contacts.noDeptData')}</Text>
          </View>
        ) : (
          tree.map((node) => renderDept(node, 0))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8fa' },
  header: { backgroundColor: Theme.bgWhite ?? '#fff' },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(80) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  emptyWrap: { paddingVertical: rpx(80), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  deptBlock: {},
  deptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    paddingVertical: rpx(20),
    paddingRight: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  deptChevron: { width: rpx(32), marginRight: rpx(8) },
  deptChevronPlaceholder: { width: rpx(32), marginRight: rpx(8) },
  deptIconWrapHollow: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  /** 部门：与申请页一致的彩色圆角图标 */
  deptIconWrapColored: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#7B68EE18',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  deptName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  deptCount: { fontSize: rpx(24), color: Theme.textSecondary, marginLeft: rpx(8) },
  userList: {
    borderTopWidth: 1,
    borderTopColor: '#e8ecf0',
    backgroundColor: '#fafbfc',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    paddingVertical: rpx(14),
    paddingRight: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf0',
  },
  userAvatar: {
    width: rpx(56),
    height: rpx(56),
    borderRadius: rpx(28),
    marginRight: rpx(14),
  },
  userAvatarPlaceholder: {
    backgroundColor: Theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: rpx(24),
    color: '#fff',
    fontWeight: '600',
  },
  userIconWrapHollow: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  /** 人员（无头像）：与申请页一致的彩色圆角图标 */
  userIconWrapColored: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(12),
    backgroundColor: '#4A90D918',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  userInfo: { flex: 1 },
  userName: { fontSize: rpx(24), color: Theme.textPrimary, fontWeight: '500', marginBottom: rpx(2) },
  userMeta: { fontSize: rpx(20), color: Theme.textSecondary },
});
