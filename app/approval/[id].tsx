import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApprovalTheme, rpx } from '@/constants/theme';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { getUserId } from '@/src/store/auth';
import { useApprovalDetail, useApprovalTaskActions } from '@/src/hooks/approval';
import { ApprovalDetailHeader } from '@/src/components/approval/ApprovalDetailHeader';
import { ApprovalDetailTimeline } from '@/src/components/approval/ApprovalDetailTimeline';
import { ApprovalDetailForm } from '@/src/components/approval/ApprovalDetailForm';
import { ApprovalDetailActions } from '@/src/components/approval/ApprovalDetailActions';
import { ApprovalDetailModals } from '@/src/components/approval/ApprovalDetailModals';
import { approvalDetailStyles as styles } from '@/src/components/approval/ApprovalDetailStyles';

export default function ApprovalDetailScreen() {
  const { t } = useTranslation();
  const { id, taskId } = useAppLocalSearchParams<{ id: string; taskId?: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  const {
    detail,
    loading,
    error,
    processDefinitionName,
    load,
    cancelModalVisible,
    setCancelModalVisible,
    cancelReason,
    setCancelReason,
    cancelling,
    handleCancelByStartUser,
  } = useApprovalDetail(id, taskId);

  const taskActions = useApprovalTaskActions(detail, load);

  const [moreMenuVisible, setMoreMenuVisible] = useState(false);

  const canOperate = !!detail?.todoTask?.id;
  const processInstance = detail?.processInstance;
  const status = processInstance?.status;
  const isApproving = status === 1;
  const currentUserId = getUserId();
  const isStartUser =
    currentUserId != null &&
    processInstance?.startUser?.id != null &&
    String(processInstance.startUser.id) === String(currentUserId);
  const canCancelAsStartUser = isApproving && !!isStartUser;

  const onRejectPress = useCallback(() => {
    Alert.alert(
      t('approval.detail.confirmReject'),
      t('approval.detail.rejectConfirmMessage'),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        {
          text: t('approval.detail.confirmReject'),
          style: 'destructive',
          onPress: taskActions.handleReject,
        },
      ]
    );
  }, [t, taskActions.handleReject]);

  const onCancelSubmit = useCallback(() => {
    if (!cancelReason.trim()) {
      Alert.alert(t('settings.tip'), t('approval.detail.cancelReasonRequired'));
      return;
    }
    handleCancelByStartUser();
  }, [cancelReason, handleCancelByStartUser, t]);

  const onStartDiscuss = useCallback(() => {
    setMoreMenuVisible(false);
    const startUser = processInstance?.startUser;
    if (startUser?.id != null) {
      router.push({
        pathname: '/im/room/new',
        params: {
          roomType: 'd',
          name: startUser.nickname || t('approval.detail.session'),
          otherUserId: String(startUser.id),
        },
      } as any);
    } else {
      Alert.alert(t('settings.tip'), t('approval.detail.cannotGetStarter'));
    }
  }, [processInstance?.startUser, router, t]);

  const onSelectedUserIdsToggle = useCallback((userId: number) => {
    taskActions.setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }, [taskActions.setSelectedUserIds]);

  const onActionSubmit = useCallback(() => {
    const m = taskActions.actionModal;
    if (m === 'copy') taskActions.handleCopy();
    else if (m === 'transfer') taskActions.handleTransfer();
    else if (m === 'delegate') taskActions.handleDelegate();
    else if (m === 'sign') taskActions.handleSign();
    else if (m === 'return') taskActions.handleReturn();
  }, [
    taskActions.actionModal,
    taskActions.handleCopy,
    taskActions.handleTransfer,
    taskActions.handleDelegate,
    taskActions.handleSign,
    taskActions.handleReturn,
  ]);

  if (loading && !detail) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={ApprovalTheme.primary} />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>
          {error ?? t('common.noData')}
        </Text>
        <Pressable style={styles.retryBtn} onPress={load}>
          <Text style={styles.retryText}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ApprovalDetailHeader onBack={() => router.back()} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          canOperate && {
            paddingBottom: rpx(120) + insets.bottom,
          },
        ]}
      >
        <ApprovalDetailForm
          processInstance={processInstance ?? null}
          processDefinitionName={processDefinitionName}
          canOperate={canOperate}
          reason={taskActions.reason}
          onReasonChange={taskActions.setReason}
        />

        <ApprovalDetailTimeline activityNodes={detail.activityNodes} />

        {!canOperate && isApproving && (
          <View style={styles.card}>
            <Text style={styles.hintText}>
              {t('approval.detail.noNeedYou')}
            </Text>
          </View>
        )}
      </ScrollView>

      {canOperate && (
        <ApprovalDetailActions
          onMorePress={() => setMoreMenuVisible(true)}
          onRejectPress={onRejectPress}
          onApprovePress={taskActions.handleApprove}
          submitting={taskActions.submitting}
        />
      )}

      <ApprovalDetailModals
        detail={detail}
        moreMenuVisible={moreMenuVisible}
        onMoreMenuClose={() => setMoreMenuVisible(false)}
        onStartDiscuss={onStartDiscuss}
        canCancelAsStartUser={canCancelAsStartUser}
        onCancelPress={() => setCancelModalVisible(true)}
        onRejectPress={onRejectPress}
        onActionModalOpen={taskActions.setActionModal}
        cancelModalVisible={cancelModalVisible}
        cancelReason={cancelReason}
        onCancelReasonChange={setCancelReason}
        onCancelSubmit={onCancelSubmit}
        cancelling={cancelling}
        onCancelModalClose={() => setCancelModalVisible(false)}
        actionModal={taskActions.actionModal}
        onActionModalClose={taskActions.closeActionModal}
        signType={taskActions.signType}
        onSignTypeChange={taskActions.setSignType}
        userList={taskActions.userList}
        userListLoading={taskActions.userListLoading}
        selectedUserId={taskActions.selectedUserId}
        onSelectedUserIdChange={taskActions.setSelectedUserId}
        selectedUserIds={taskActions.selectedUserIds}
        onSelectedUserIdsToggle={onSelectedUserIdsToggle}
        returnNodes={taskActions.returnNodes}
        returnNodesLoading={taskActions.returnNodesLoading}
        returnTargetKey={taskActions.returnTargetKey}
        onReturnTargetKeyChange={taskActions.setReturnTargetKey}
        modalReason={taskActions.modalReason}
        onModalReasonChange={taskActions.setModalReason}
        actionSubmitting={taskActions.actionSubmitting}
        onActionSubmit={onActionSubmit}
      />
    </View>
  );
}
