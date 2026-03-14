import React from 'react';
import type { ApprovalDetail } from '@/src/services/bpm/processInstance';
import type { ActionModalType } from '@/src/hooks/approval';
import { ApprovalMoreMenuModal } from './ApprovalMoreMenuModal';
import { ApprovalCancelModal } from './ApprovalCancelModal';
import { ApprovalActionModal } from './ApprovalActionModal';

type Props = {
  detail: ApprovalDetail | null;
  moreMenuVisible: boolean;
  onMoreMenuClose: () => void;
  onStartDiscuss: () => void;
  canCancelAsStartUser: boolean;
  onCancelPress: () => void;
  onRejectPress: () => void;
  onActionModalOpen: (key: ActionModalType) => void;
  cancelModalVisible: boolean;
  cancelReason: string;
  onCancelReasonChange: (v: string) => void;
  onCancelSubmit: () => void;
  cancelling: boolean;
  onCancelModalClose: () => void;
  actionModal: ActionModalType;
  onActionModalClose: () => void;
  signType: 'before' | 'after';
  onSignTypeChange: (v: 'before' | 'after') => void;
  userList: import('@/src/services/systemUser').SystemUserVO[];
  userListLoading: boolean;
  selectedUserId: number | null;
  onSelectedUserIdChange: (id: number) => void;
  selectedUserIds: Set<number>;
  onSelectedUserIdsToggle: (id: number) => void;
  returnNodes: { taskDefinitionKey: string; name: string }[];
  returnNodesLoading: boolean;
  returnTargetKey: string | null;
  onReturnTargetKeyChange: (key: string) => void;
  modalReason: string;
  onModalReasonChange: (v: string) => void;
  actionSubmitting: boolean;
  onActionSubmit: () => void;
};

export function ApprovalDetailModals(props: Props) {
  const todoTask = props.detail?.todoTask;

  return (
    <>
      <ApprovalMoreMenuModal
        visible={props.moreMenuVisible}
        onClose={props.onMoreMenuClose}
        buttonsSetting={todoTask?.buttonsSetting}
        canCancelAsStartUser={props.canCancelAsStartUser}
        onCancelPress={props.onCancelPress}
        onRejectPress={props.onRejectPress}
        onStartDiscuss={props.onStartDiscuss}
        onActionModalOpen={props.onActionModalOpen}
      />
      <ApprovalCancelModal
        visible={props.cancelModalVisible}
        onClose={props.onCancelModalClose}
        cancelReason={props.cancelReason}
        onCancelReasonChange={props.onCancelReasonChange}
        onCancelSubmit={props.onCancelSubmit}
        cancelling={props.cancelling}
      />
      <ApprovalActionModal
        actionModal={props.actionModal}
        visible={!!props.actionModal}
        onClose={props.onActionModalClose}
        signType={props.signType}
        onSignTypeChange={props.onSignTypeChange}
        userList={props.userList}
        userListLoading={props.userListLoading}
        selectedUserId={props.selectedUserId}
        onSelectedUserIdChange={props.onSelectedUserIdChange}
        selectedUserIds={props.selectedUserIds}
        onSelectedUserIdsToggle={props.onSelectedUserIdsToggle}
        returnNodes={props.returnNodes}
        returnNodesLoading={props.returnNodesLoading}
        returnTargetKey={props.returnTargetKey}
        onReturnTargetKeyChange={props.onReturnTargetKeyChange}
        modalReason={props.modalReason}
        onModalReasonChange={props.onModalReasonChange}
        actionSubmitting={props.actionSubmitting}
        onActionSubmit={props.onActionSubmit}
      />
    </>
  );
}
