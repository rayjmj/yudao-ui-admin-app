/**
 * 选择申请人 - 通讯录风格：顶部搜索 + 部门-员工平铺 + 多选，确定返回用于「我审批的」筛选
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
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { isUnauthorizedError } from '@/src/services/api';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import { useApprovalApplicantFilter, type ApplicantFilterUser } from '@/src/contexts/ApprovalApplicantFilterContext';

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
        map.set(Number(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}

export default function SelectApplicantScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { applicants, setApplicants } = useApprovalApplicantFilter();
  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(applicants.map((a) => a.id))
  );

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
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (applicants?.length) {
      setSelectedIds(new Set(applicants.map((a) => a.id)));
    }
  }, [applicants.map((a) => a.id).join(',')]);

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

  const toggleUser = (user: SystemUserVO) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = () => {
    const users = allUsers.filter((u) => selectedIds.has(u.id));
    setApplicants(
      users.map((u) => ({
        id: u.id,
        name: u.nickname || u.username || String(u.id),
      }))
    );
    router.back();
  };

  const onClear = () => {
    setSelectedIds(new Set());
    setApplicants([]);
    router.back();
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return '';
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? '';
  };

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
          placeholder={t('approval.selectApplicant.searchPlaceholder')}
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

      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: rpx(160) + insets.bottom }]}
      >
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
                  <Pressable key={u.id} style={styles.userRow} onPress={() => toggleUser(u)}>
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
                      <Text style={styles.userMeta}>{getPostName(u.postIds) || t('common.employee')}</Text>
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

      <View style={[styles.footer, { paddingBottom: Math.max(rpx(24), insets.bottom) + rpx(24) }]}>
        <Pressable style={styles.clearBtn} onPress={onClear}>
          <Text style={styles.clearBtnText}>{t('approval.selectApplicant.clear')}</Text>
        </Pressable>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>
            {selectedIds.size > 0 ? t('common.confirmSelect', { count: selectedIds.size }) : t('common.confirm')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ApprovalTheme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: rpx(160) },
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
    borderColor: ApprovalTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: ApprovalTheme.primary,
    borderColor: ApprovalTheme.primary,
  },
  emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    padding: rpx(24),
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ApprovalTheme.border,
    gap: rpx(16),
  },
  clearBtn: {
    flex: 1,
    paddingVertical: rpx(24),
    borderRadius: rpx(8),
    alignItems: 'center',
    backgroundColor: ApprovalTheme.primaryLight,
  },
  clearBtnText: { fontSize: rpx(30), color: ApprovalTheme.primary, fontWeight: '500' },
  confirmBtn: {
    flex: 1,
    backgroundColor: ApprovalTheme.primary,
    paddingVertical: rpx(24),
    borderRadius: rpx(8),
    alignItems: 'center',
  },
  confirmBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
