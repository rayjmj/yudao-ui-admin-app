/**
 * 选择汇报对象（与通讯录同款：顶部搜索 + 部门-员工平铺 + 多选）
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
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { isUnauthorizedError } from '@/src/services/api';
import { getSimpleDeptList, type DeptVO } from '@/src/services/dept';
import { getUserPage, type SystemUserVO } from '@/src/services/systemUser';
import { getSimplePostList } from '@/src/services/post';
import { useReportReceivers } from '@/src/contexts/ReportReceiverContext';

interface DeptSection {
  deptId: number;
  deptName: string;
  users: SystemUserVO[];
}

/** 岗位 id → 名称，支持 number/string 两种 key */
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

export default function SelectReceiversScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.selectReceivers')} /> });
  }, [navigation, t, i18n.language]);
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const { receiverList, setReceiverList } = useReportReceivers();
  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(receiverList.map((r) => r.id))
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
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('report.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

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
  }, [depts, allUsers, searchKeyword]);

  const toggle = (user: SystemUserVO) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = () => {
    const list = allUsers
      .filter((u) => selectedIds.has(u.id))
      .map((u) => ({ id: u.id, name: u.nickname || u.username || t('report.unknown') }));
    setReceiverList(list);
    router.back();
  };

  const getPostName = (postIds?: number[] | string[]) => {
    if (!postIds || postIds.length === 0) return t('common.employee');
    const first = postIds[0];
    return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? t('common.employee');
  };

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={ReportTheme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* 搜索栏（与通讯录一致） */}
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

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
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

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, rpx(24)) }]}>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>{t('common.confirmSelect', { count: selectedIds.size })}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage },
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
    backgroundColor: ReportTheme.primaryLight + '60',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(24),
  },
  deptName: {
    fontSize: rpx(26),
    color: Theme.textPrimary,
    fontWeight: '600',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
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
    backgroundColor: ReportTheme.primary,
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
    backgroundColor: ReportTheme.primary,
    borderColor: ReportTheme.primary,
  },
  emptyWrap: { paddingVertical: rpx(60), alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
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
    backgroundColor: ReportTheme.primary,
    paddingVertical: rpx(24),
    borderRadius: rpx(8),
    alignItems: 'center',
  },
  confirmBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
