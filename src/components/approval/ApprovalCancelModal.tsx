import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  visible: boolean;
  onClose: () => void;
  cancelReason: string;
  onCancelReasonChange: (v: string) => void;
  onCancelSubmit: () => void;
  cancelling: boolean;
};

export function ApprovalCancelModal({
  visible,
  onClose,
  cancelReason,
  onCancelReasonChange,
  onCancelSubmit,
  cancelling,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <View style={styles.moreOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.modalBox,
            { marginHorizontal: rpx(32), paddingBottom: insets.bottom + rpx(24) },
          ]}
        >
          <Text style={styles.modalTitle}>{t('approval.detail.starterCancel')}</Text>
          <Text style={styles.modalLabel}>{t('approval.detail.cancelReasonLabel')}</Text>
          <SafeTextInput
            style={styles.modalInput}
            placeholder={t('approval.detail.cancelReasonPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={cancelReason}
            onChangeText={onCancelReasonChange}
            multiline
            numberOfLines={2}
          />
          <View style={styles.modalActions}>
            <Pressable style={[styles.modalBtn, styles.modalBtnCancel]} onPress={onClose}>
              <Text style={styles.modalBtnCancelText}>{t('settings.cancel')}</Text>
            </Pressable>
            <Pressable
              style={[styles.modalBtn, styles.modalBtnSubmit]}
              onPress={onCancelSubmit}
              disabled={cancelling}
            >
              {cancelling ? (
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
