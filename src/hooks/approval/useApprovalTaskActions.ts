/**
 * 审批任务操作：通过、驳回、抄送、转办、委派、加签、退回
 */
import { useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  approveTask,
  rejectTask,
  copyTask,
  transferTask,
  delegateTask,
  signCreateTask,
  returnTask,
  getTaskListByReturn,
} from '@/src/services/bpm/task';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import type { ApprovalDetail } from '@/src/services/bpm/processInstance';
import { useAppRouter } from '@/src/platform/useAppRouter';

export type ActionModalType = 'copy' | 'transfer' | 'delegate' | 'sign' | 'return' | null;

export function useApprovalTaskActions(
  detail: ApprovalDetail | null,
  load: () => Promise<void>,
  onSuccessBack?: () => void
) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const todoId = detail?.todoTask?.id ?? null;

  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionModal, setActionModal] = useState<ActionModalType>(null);
  const [userList, setUserList] = useState<SystemUserVO[]>([]);
  const [userListLoading, setUserListLoading] = useState(false);
  const [returnNodes, setReturnNodes] = useState<{ taskDefinitionKey: string; name: string }[]>([]);
  const [returnNodesLoading, setReturnNodesLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());
  const [signType, setSignType] = useState<'before' | 'after'>('after');
  const [returnTargetKey, setReturnTargetKey] = useState<string | null>(null);
  const [modalReason, setModalReason] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const goBack = useCallback(() => {
    if (onSuccessBack) onSuccessBack();
    else router.back();
  }, [onSuccessBack, router]);

  useEffect(() => {
    if (!actionModal) return;
    if (actionModal === 'return') {
      if (!todoId) return;
      setReturnNodesLoading(true);
      setReturnNodes([]);
      getTaskListByReturn(todoId)
        .then((list) => setReturnNodes(Array.isArray(list) ? list : []))
        .catch(() => setReturnNodes([]))
        .finally(() => setReturnNodesLoading(false));
      return;
    }
    setUserListLoading(true);
    getSimpleUserList()
      .then(setUserList)
      .catch(() => setUserList([]))
      .finally(() => setUserListLoading(false));
  }, [actionModal, todoId]);

  const closeActionModal = useCallback(() => {
    setActionModal(null);
    setSelectedUserId(null);
    setSelectedUserIds(new Set());
    setReturnTargetKey(null);
    setModalReason('');
  }, []);

  const handleCopy = useCallback(async () => {
    if (!todoId || !selectedUserId) {
      Alert.alert(t('settings.tip'), t('approval.detail.selectCopyUser'));
      return;
    }
    setActionSubmitting(true);
    try {
      await copyTask({
        id: todoId,
        copyUserIds: [selectedUserId],
        copyReason: modalReason.trim() || undefined,
      });
      closeActionModal();
      Alert.alert(t('settings.success'), t('approval.detail.copySuccess'), [
        { text: t('settings.confirm'), onPress: () => load() },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('common.retryLater'));
    } finally {
      setActionSubmitting(false);
    }
  }, [todoId, selectedUserId, modalReason, closeActionModal, load, t]);

  const handleTransfer = useCallback(async () => {
    if (!todoId || selectedUserId == null) {
      Alert.alert(t('settings.tip'), t('approval.detail.selectTransferUser'));
      return;
    }
    setActionSubmitting(true);
    try {
      await transferTask({
        id: todoId,
        assigneeUserId: selectedUserId,
        reason: modalReason.trim() || undefined,
      });
      closeActionModal();
      Alert.alert(t('settings.success'), t('approval.detail.transferSuccess'), [
        { text: t('settings.confirm'), onPress: goBack },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('common.retryLater'));
    } finally {
      setActionSubmitting(false);
    }
  }, [todoId, selectedUserId, modalReason, closeActionModal, goBack, t]);

  const handleDelegate = useCallback(async () => {
    if (!todoId || selectedUserId == null) {
      Alert.alert(t('settings.tip'), t('approval.detail.selectDelegateUser'));
      return;
    }
    setActionSubmitting(true);
    try {
      await delegateTask({
        id: todoId,
        delegateUserId: selectedUserId,
        reason: modalReason.trim() || undefined,
      });
      closeActionModal();
      Alert.alert(t('settings.success'), t('approval.detail.delegateSuccess'), [
        { text: t('settings.confirm'), onPress: goBack },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('common.retryLater'));
    } finally {
      setActionSubmitting(false);
    }
  }, [todoId, selectedUserId, modalReason, closeActionModal, goBack, t]);

  const handleSign = useCallback(async () => {
    if (!todoId || selectedUserIds.size === 0) {
      Alert.alert(t('settings.tip'), t('approval.detail.selectSignUser'));
      return;
    }
    setActionSubmitting(true);
    try {
      await signCreateTask({
        id: todoId,
        type: signType,
        reason: modalReason.trim() || undefined,
        userIds: Array.from(selectedUserIds),
      });
      closeActionModal();
      Alert.alert(t('settings.success'), t('approval.detail.signSuccess'), [
        { text: t('settings.confirm'), onPress: () => load() },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('common.retryLater'));
    } finally {
      setActionSubmitting(false);
    }
  }, [todoId, selectedUserIds, signType, modalReason, closeActionModal, load, t]);

  const handleReturn = useCallback(async () => {
    if (!todoId || !returnTargetKey) {
      Alert.alert(t('settings.tip'), t('approval.detail.selectReturnNode'));
      return;
    }
    if (!modalReason.trim()) {
      Alert.alert(t('settings.tip'), t('approval.detail.returnReasonRequired'));
      return;
    }
    setActionSubmitting(true);
    try {
      await returnTask({
        id: todoId,
        reason: modalReason.trim(),
        targetTaskDefinitionKey: returnTargetKey,
      });
      closeActionModal();
      Alert.alert(t('settings.success'), t('approval.detail.returnSuccess'), [
        { text: t('settings.confirm'), onPress: goBack },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('common.retryLater'));
    } finally {
      setActionSubmitting(false);
    }
  }, [todoId, returnTargetKey, modalReason, closeActionModal, goBack, t]);

  const handleApprove = useCallback(async () => {
    if (!todoId) return;
    setSubmitting(true);
    try {
      await approveTask({ id: todoId, reason: reason.trim() || undefined });
      Alert.alert(t('settings.success'), t('approval.detail.approveSuccess'), [
        { text: t('settings.confirm'), onPress: goBack },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('approval.detail.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  }, [todoId, reason, goBack, t]);

  const handleReject = useCallback(async () => {
    if (!todoId) return;
    setSubmitting(true);
    try {
      await rejectTask({ id: todoId, reason: reason.trim() || undefined });
      Alert.alert(t('settings.success'), t('approval.detail.rejectSuccess'), [
        { text: t('settings.confirm'), onPress: goBack },
      ]);
    } catch (e) {
      Alert.alert(t('settings.tip'), e instanceof Error ? e.message : t('approval.detail.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  }, [todoId, reason, goBack, t]);

  return {
    reason,
    setReason,
    submitting,
    handleApprove,
    handleReject,
    actionModal,
    setActionModal,
    userList,
    userListLoading,
    returnNodes,
    returnNodesLoading,
    selectedUserId,
    setSelectedUserId,
    selectedUserIds,
    setSelectedUserIds,
    signType,
    setSignType,
    returnTargetKey,
    setReturnTargetKey,
    modalReason,
    setModalReason,
    actionSubmitting,
    closeActionModal,
    handleCopy,
    handleTransfer,
    handleDelegate,
    handleSign,
    handleReturn,
  };
}
