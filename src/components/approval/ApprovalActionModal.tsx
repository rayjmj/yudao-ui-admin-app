import React from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, ApprovalTheme, rpx } from '@/constants/theme';
import SafeTextInput from '@/src/platform/SafeTextInput';
import type { SystemUserVO } from '@/src/services/systemUser';
import type { ActionModalType } from '@/src/hooks/approval';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  actionModal: ActionModalType;
  visible: boolean;
  onClose: () => void;
  signType: 'before' | 'after';
  onSignTypeChange: (v: 'before' | 'after') => void;
  userList: SystemUserVO[];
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

export function ApprovalActionModal({
  actionModal,
  visible,
  onClose,
  signType,
  onSignTypeChange,
  userList,
  userListLoading,
  selectedUserId,
  onSelectedUserIdChange,
  selectedUserIds,
  onSelectedUserIdsToggle,
  returnNodes,
  returnNodesLoading,
  returnTargetKey,
  onReturnTargetKeyChange,
  modalReason,
  onModalReasonChange,
  actionSubmitting,
  onActionSubmit,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const title = actionModal
    ? {
        copy: t('approval.detail.copy'),
        transfer: t('approval.detail.transfer'),
        delegate: t('approval.detail.delegate'),
        sign: t('approval.detail.sign'),
        return: t('approval.detail.return'),
      }[actionModal]
    : '';

  const showSignType = actionModal === 'sign';
  const showUserListSingle = actionModal === 'copy' || actionModal === 'transfer' || actionModal === 'delegate';
  const showUserListMulti = actionModal === 'sign';
  const showReturnList = actionModal === 'return';

  const reasonLabel =
    actionModal === 'return'
      ? t('approval.detail.returnReasonLabel')
      : t('approval.detail.opinionOptional');
  const reasonPlaceholder =
    actionModal === 'return'
      ? t('approval.detail.returnReasonRequired')
      : t('approval.detail.optional');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalBox, { paddingBottom: insets.bottom + rpx(24) }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={styles.modalClose}>{t('common.close')}</Text>
            </Pressable>
          </View>

          {showSignType && (
            <View style={styles.signTypeRow}>
              <Pressable
                style={[styles.signTypeBtn, signType === 'before' && styles.signTypeBtnActive]}
                onPress={() => onSignTypeChange('before')}
              >
                <Text style={[styles.signTypeText, signType === 'before' && styles.signTypeTextActive]}>
                  {t('approval.detail.signBefore')}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.signTypeBtn, signType === 'after' && styles.signTypeBtnActive]}
                onPress={() => onSignTypeChange('after')}
              >
                <Text style={[styles.signTypeText, signType === 'after' && styles.signTypeTextActive]}>
                  {t('approval.detail.signAfter')}
                </Text>
              </Pressable>
            </View>
          )}

          {showUserListSingle && (
            <View style={styles.modalListWrap}>
              {userListLoading ? (
                <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
              ) : (
                <FlatList
                  data={userList}
                  keyExtractor={(item) => String(item.id)}
                  style={styles.modalList}
                  renderItem={({ item }) => {
                    const selected = selectedUserId === item.id;
                    return (
                      <Pressable
                        style={[styles.modalRow, selected && styles.modalRowSelected]}
                        onPress={() => onSelectedUserIdChange(item.id)}
                      >
                        <Text style={styles.modalRowName}>{item.nickname ?? item.username}</Text>
                        {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          )}

          {showUserListMulti && (
            <View style={styles.modalListWrap}>
              {userListLoading ? (
                <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
              ) : (
                <FlatList
                  data={userList}
                  keyExtractor={(item) => String(item.id)}
                  style={styles.modalList}
                  renderItem={({ item }) => {
                    const selected = selectedUserIds.has(item.id);
                    return (
                      <Pressable
                        style={[styles.modalRow, selected && styles.modalRowSelected]}
                        onPress={() => onSelectedUserIdsToggle(item.id)}
                      >
                        <Text style={styles.modalRowName}>{item.nickname ?? item.username}</Text>
                        {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          )}

          {showReturnList && (
            <View style={styles.modalListWrap}>
              {returnNodesLoading ? (
                <ActivityIndicator size="small" color={ApprovalTheme.primary} style={styles.modalLoader} />
              ) : returnNodes.length === 0 ? (
                <Text style={styles.modalEmpty}>{t('approval.detail.noReturnNodes')}</Text>
              ) : (
                <FlatList
                  data={returnNodes}
                  keyExtractor={(item) => item.taskDefinitionKey}
                  style={styles.modalList}
                  renderItem={({ item }) => {
                    const selected = returnTargetKey === item.taskDefinitionKey;
                    return (
                      <Pressable
                        style={[styles.modalRow, selected && styles.modalRowSelected]}
                        onPress={() => onReturnTargetKeyChange(item.taskDefinitionKey)}
                      >
                        <Text style={styles.modalRowName}>{item.name || item.taskDefinitionKey}</Text>
                        {selected && <Text style={styles.modalRowCheck}>✓</Text>}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          )}

          <Text style={styles.modalLabel}>{reasonLabel}</Text>
          <SafeTextInput
            style={styles.modalInput}
            placeholder={reasonPlaceholder}
            placeholderTextColor={Theme.textPlaceholder}
            value={modalReason}
            onChangeText={onModalReasonChange}
            multiline
            numberOfLines={2}
          />
          <View style={styles.modalActions}>
            <Pressable style={[styles.modalBtn, styles.modalBtnCancel]} onPress={onClose}>
              <Text style={styles.modalBtnCancelText}>{t('settings.cancel')}</Text>
            </Pressable>
            <Pressable
              style={[styles.modalBtn, styles.modalBtnSubmit]}
              onPress={onActionSubmit}
              disabled={actionSubmitting}
            >
              {actionSubmitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.modalBtnSubmitText}>{t('common.submit')}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
