/**
 * 选择审批人（与通讯录同款：顶部搜索 + 部门-员工平铺 + 多选）
 * 由发起页传入待选节点，本页确认后回写结果到 context，发起页 useFocusEffect 取结果更新选中人
 */
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApprovalTheme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import {
  useApprovalSelect,
  type PendingApproverNode,
} from '@/src/contexts/ApprovalSelectContext';
import {
  buildDeptSections,
  getPostName,
  createUserSelectStyles,
} from '@/src/features/userSelect';
import { useUserSelectData } from '@/src/hooks/userSelect';
import { UserSelectSearchBar, UserSelectDeptList } from '@/src/components/userSelect';
import type { SystemUserVO } from '@/src/services/systemUser';

const styles = createUserSelectStyles(ApprovalTheme.primary, ApprovalTheme.bgPage);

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

  const { depts, allUsers, postMap, loading } = useUserSelectData('paginated');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(effectiveNode?.initialIds ?? []));

  useEffect(() => {
    if (effectiveNode?.initialIds?.length) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        effectiveNode.initialIds.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [effectiveNode?.initialIds?.join(',')]);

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

  const getPostLabel = (u: SystemUserVO) =>
    getPostName(postMap, u.postIds, t('common.employee'));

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
      <UserSelectSearchBar value={searchKeyword} onChangeText={setSearchKeyword} />
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        <UserSelectDeptList
          sections={sections}
          selectedIds={selectedIds}
          getPostLabel={getPostLabel}
          onToggle={toggle}
          styles={styles}
          emptyText={searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
        />
      </ScrollView>
      <View style={styles.footer}>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>{t('common.confirmSelect', { count: selectedIds.size })}</Text>
        </Pressable>
      </View>
    </View>
  );
}
