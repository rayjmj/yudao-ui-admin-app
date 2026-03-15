/**
 * 选择会议参与人 — 与选择审批人同款：全屏 + 顶部搜索 + 部门列表 + 底部确定按钮
 */
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Theme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setMeetingParticipantResult } from '@/src/store/meetingParticipantSelect';
import {
  buildDeptSections,
  getPostName,
  createUserSelectStyles,
} from '@/src/features/userSelect';
import { useUserSelectData } from '@/src/hooks/userSelect';
import { UserSelectSearchBar, UserSelectDeptList } from '@/src/components/userSelect';
import type { SystemUserVO } from '@/src/services/systemUser';

const MEETING_BLUE = '#1890ff';
const styles = createUserSelectStyles(MEETING_BLUE, Theme.bgPage);

export default function SelectMeetingParticipantsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ initialIds?: string }>();

  const initialIds = useMemo(() => {
    const s = params?.initialIds ?? '';
    return s
      .split(',')
      .map((x) => parseInt(x.trim(), 10))
      .filter((n) => !Number.isNaN(n));
  }, [params?.initialIds]);

  const { allUsers, depts, postMap, loading } = useUserSelectData('simpleExcludeSelf', {
    tipKey: 'common.tip',
    errorTipKey: 'common.failed',
  });
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(initialIds));

  useEffect(() => {
    if (initialIds.length > 0) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        initialIds.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [initialIds.join(',')]);

  const sections = useMemo(
    () => buildDeptSections(depts, allUsers, searchKeyword, t),
    [depts, allUsers, searchKeyword, t]
  );

  const toggle = (user: SystemUserVO) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = () => {
    const users = allUsers.filter((u) => selectedIds.has(u.id));
    setMeetingParticipantResult(users);
    router.back();
  };

  const getPostLabel = (u: SystemUserVO) =>
    getPostName(postMap, u.postIds, t('common.employee'));

  const header = (
    <View style={[headerStyles.header, { paddingTop: insets.top }]}>
      <View style={headerStyles.inner}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.5} style={headerStyles.backBtn}>
          <Text style={headerStyles.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={headerStyles.title}>{t('im.addParticipant')}</Text>
        <View style={headerStyles.backBtn} />
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.page}>
        {header}
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={MEETING_BLUE} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {header}
      <UserSelectSearchBar value={searchKeyword} onChangeText={setSearchKeyword} />
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 }]}
      >
        <UserSelectDeptList
          sections={sections}
          selectedIds={selectedIds}
          getPostLabel={getPostLabel}
          onToggle={toggle}
          styles={styles}
          emptyText={searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
        />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>{t('common.confirmSelect', { count: selectedIds.size })}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const headerStyles = {
  header: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 2,
  },
  inner: {
    height: 44,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
  },
  backBtn: { width: 32, alignItems: 'flex-start' as const, justifyContent: 'center' as const },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' as const },
  title: { flex: 1, textAlign: 'center' as const, fontSize: 17, fontWeight: '600' as const, color: Theme.textPrimary },
};
