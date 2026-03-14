import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { IconIon } from '@/src/platform/IconIon';
import { buildMoreOperationItems } from '@/src/features/approval/detailUtils';
import type { ActionModalType } from '@/src/hooks/approval';
import type { ApprovalDetail } from '@/src/services/bpm/processInstance';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  visible: boolean;
  onClose: () => void;
  buttonsSetting: NonNullable<ApprovalDetail['todoTask']>['buttonsSetting'];
  canCancelAsStartUser: boolean;
  onCancelPress: () => void;
  onRejectPress: () => void;
  onStartDiscuss: () => void;
  onActionModalOpen: (key: ActionModalType) => void;
};

export function ApprovalMoreMenuModal({
  visible,
  onClose,
  buttonsSetting,
  canCancelAsStartUser,
  onCancelPress,
  onRejectPress,
  onStartDiscuss,
  onActionModalOpen,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const moreItems = [
    ...(canCancelAsStartUser
      ? [{ key: 'cancel' as const, label: t('approval.detail.cancelProcess'), icon: 'trash-outline' as const }]
      : []),
    ...buildMoreOperationItems(buttonsSetting, (k) => t('approval.moreOps.' + k)),
  ];

  const handleMoreItemPress = (key: string) => {
    onClose();
    if (key === 'cancel') onCancelPress();
    else if (key === 'reject') onRejectPress();
    else onActionModalOpen(key as ActionModalType);
  };

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <View style={styles.moreOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.moreSheet, { paddingBottom: insets.bottom + rpx(24) }]}>
          <Pressable style={styles.moreItem} onPress={onStartDiscuss}>
            <IconIon name="chatbubble-outline" size={rpx(36)} color={Theme.textSecondary} style={styles.moreItemIcon} />
            <Text style={styles.moreItemText}>{t('approval.detail.startDiscuss')}</Text>
          </Pressable>
          {moreItems.map(({ key, label, icon }) => (
            <Pressable key={key} style={styles.moreItem} onPress={() => handleMoreItemPress(key)}>
              <IconIon name={icon} size={rpx(36)} color={Theme.textSecondary} style={styles.moreItemIcon} />
              <Text style={styles.moreItemText}>{label}</Text>
            </Pressable>
          ))}
          <View style={styles.moreItemDivider} />
          <Pressable style={styles.moreItemClose} onPress={onClose}>
            <Text style={styles.moreItemCloseText}>{t('settings.cancel')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
