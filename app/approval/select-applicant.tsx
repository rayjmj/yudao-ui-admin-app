/**
 * 选择申请人 - 通讯录风格：顶部搜索 + 部门-员工平铺 + 多选，确定返回用于「我审批的」筛选
 */
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApprovalApplicantFilter } from '@/src/contexts/ApprovalApplicantFilterContext';
import {
  buildDeptSections,
  getPostName,
  createUserSelectStyles,
} from '@/src/features/userSelect';
import { useUserSelectData } from '@/src/hooks/userSelect';
import { UserSelectSearchBar, UserSelectDeptList } from '@/src/components/userSelect';
import type { SystemUserVO } from '@/src/services/systemUser';
import { ApprovalTheme } from '@/constants/theme';

const styles = createUserSelectStyles(ApprovalTheme.primary, ApprovalTheme.bgPage);

export default function SelectApplicantScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { applicants, setApplicants } = useApprovalApplicantFilter();

  const { depts, allUsers, postMap, loading } = useUserSelectData('paginated');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(applicants.map((a) => a.id)));

  useEffect(() => {
    if (applicants?.length) {
      setSelectedIds(new Set(applicants.map((a) => a.id)));
    }
  }, [applicants.map((a) => a.id).join(',')]);

  const sections = useMemo(
    () => buildDeptSections(depts, allUsers, searchKeyword, t),
    [depts, allUsers, searchKeyword, t]
  );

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

  const getPostLabel = (u: SystemUserVO) =>
    getPostName(postMap, u.postIds, '') || t('common.employee');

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
      <UserSelectSearchBar
        value={searchKeyword}
        onChangeText={setSearchKeyword}
        placeholder={t('approval.selectApplicant.searchPlaceholder')}
      />
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: rpx(160) + insets.bottom }]}
      >
        <UserSelectDeptList
          sections={sections}
          selectedIds={selectedIds}
          getPostLabel={getPostLabel}
          onToggle={toggleUser}
          styles={styles}
          emptyText={searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
        />
      </ScrollView>
      <View style={[applicantFooterStyles.footer, { paddingBottom: Math.max(rpx(24), insets.bottom) + rpx(24) }]}>
        <Pressable style={applicantFooterStyles.clearBtn} onPress={onClear}>
          <Text style={applicantFooterStyles.clearBtnText}>{t('approval.selectApplicant.clear')}</Text>
        </Pressable>
        <Pressable style={applicantFooterStyles.confirmBtn} onPress={onConfirm}>
          <Text style={applicantFooterStyles.confirmBtnText}>
            {selectedIds.size > 0 ? t('common.confirmSelect', { count: selectedIds.size }) : t('common.confirm')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const applicantFooterStyles = StyleSheet.create({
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
