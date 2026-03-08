/**
 * 选择审批人（与通讯录同款：顶部搜索 + 部门-员工平铺 + 多选）
 * 由发起页传入待选节点，本页确认后回写结果到 context，发起页 useFocusEffect 取结果更新选中人
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { IconFA } from '@/src/platform/IconFA';
import { isUnauthorizedError } from '@/src/services/api';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import {
  useApprovalSelect,
  type PendingApproverNode,
} from '@/src/contexts/ApprovalSelectContext';

interface DeptSection {
  deptId: number;
  deptName: string;
  users: SystemUserVO[];
}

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

export default function SelectApproversScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const params = useAppLocalSearchParams<{ nodeId?: string; nodeName?: string; initialIds?: string }>();
  const { pendingNode, setPendingNode, setSelectResult } = useApprovalSelect();

  const effectiveNode = useMemo((): PendingApproverNode | null => {
    if (pendingNode) return pendingNode;
    if (!params?.nodeId) return null;
    const ids = params.initialIds
      ? params.initialIds
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !Number.isNaN(n))
      : [];
    return {
      nodeId: params.nodeId,
      nodeName: params.nodeName ?? t('approval.selectApprovers.approver'),
      initialIds: ids,
    };
  }, [pendingNode, params?.nodeId, params?.nodeName, params?.initialIds, t]);

  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(effectiveNode?.initialIds ?? []));

  const loadData = useCallback(async () => {
    try {
      const [deptList, posts] = await Promise.all([
        getSimpleDeptList(),
        loadPostsMap(),
      ]);
      setDepts(deptList);
      setPostMap(posts);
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
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (effectiveNode?.initialIds?.length) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        effectiveNode.initialIds.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [effectiveNode?.initialIds?.join(',')]);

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
          deptName: t('common.unassignedDept'),
          users: list.sort((a, b) =>
            (a.nickname || a.username || '').localeCompare(b.nickname || b.username || '', 'zh-Hans')
          ),
        });
      }
    });

    return result;
  }, [depts, allUsers, searchKeyword, t]);

  const toggle = (user: SystemUserVO) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = () => {
    if (!effectiveNode) {
      router.back();
      return;
    }
    const users = allUsers.filter((u) => selectedIds.has(u.id));
    setSelectResult({
      nodeId: effectiveNode.nodeId,
      userIds: users.map((u) => u.id),
      users,
    });
    setPendingNode(null);
    router.back();
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return t('common.employee');
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? t('common.employee');
  };

  if (!effectiveNode) {
    return (
      <View style={styles.page}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>{t('approval.selectApprovers.enterFromStart')}</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>{t('common.back')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={ApprovalTheme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.searchWrap}>
        <IconFA name="search" size={18} color={Theme.textSecondary} style={styles.searchIcon} />
        <SafeTextInput
          style={styles.searchInput}
          placeholder={t('common.searchByName')}
          placeholderTextColor={Theme.textPlaceholder}
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          returnKeyType="search"
        />
        {searchKeyword.length > 0 && (
          <Pressable onPress={() => setSearchKeyword('')} hitSlop={8}>
            <IconFA name="times-circle" size={18} color={Theme.textSecondary} />
          </Pressable>
        )}
      </View>

      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        {sections.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.deptId}>
              <View style={styles.deptHeader}>
                <Text style={styles.deptName}>{section.deptName}</Text>
              </View>
              {section.users.map((u) => {
                const checked = selectedIds.has(u.id);
                return (
                  <Pressable key={u.id} style={styles.userRow} onPress={() => toggle(u)}>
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
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked ? (
                        <IconFA name="check" size={14} color="#fff" />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>{t('common.confirmSelect', { count: selectedIds.size })}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ApprovalTheme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(120) },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: rpx(200) },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(20),
    marginVertical: rpx(16),
    paddingHorizontal: rpx(20),
    height: 40,
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
  },
  searchIcon: { marginRight: rpx(12) },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: rpx(28),
    color: Theme.textPrimary,
    paddingVertical: 0,
    padding: 0,
  },
  deptHeader: {
    backgroundColor: '#E6F4FF60',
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
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  userAvatar: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(40),
    marginRight: rpx(20),
  },
  userAvatarPlaceholder: {
    backgroundColor: ApprovalTheme.primary,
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
    width: rpx(40),
    height: rpx(40),
    borderRadius: rpx(8),
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: ApprovalTheme.primary,
    borderColor: ApprovalTheme.primary,
  },
  emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  backBtn: { marginTop: rpx(24), paddingVertical: rpx(16), paddingHorizontal: rpx(32), backgroundColor: ApprovalTheme.primary, borderRadius: rpx(8) },
  backBtnText: { fontSize: rpx(28), color: '#fff', fontWeight: '600' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: rpx(24),
    paddingBottom: rpx(48),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
  },
  confirmBtn: {
    backgroundColor: ApprovalTheme.primary,
    paddingVertical: rpx(24),
    borderRadius: rpx(12),
    alignItems: 'center',
  },
  confirmBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
