import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rpx } from '@/constants/theme';
import { IconIon } from '@/src/platform/IconIon';
import { approvalDetailStyles as styles } from './ApprovalDetailStyles';

type Props = {
  onMorePress: () => void;
  onRejectPress: () => void;
  onApprovePress: () => void;
  submitting: boolean;
};

export function ApprovalDetailActions({
  onMorePress,
  onRejectPress,
  onApprovePress,
  submitting,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingBottom: insets.bottom + rpx(16),
          paddingLeft: insets.left + rpx(24),
          paddingRight: insets.right + rpx(24),
        },
      ]}
    >
      <Pressable style={styles.moreBtn} onPress={onMorePress}>
        <Text style={styles.moreBtnIcon}>☰</Text>
        <Text style={styles.moreBtnText}>{t('approval.detail.more')}</Text>
      </Pressable>
      <View style={styles.twoBtnRow}>
        <Pressable
          style={[styles.rejectBtn, submitting && styles.rejectBtnDisabled]}
          onPress={onRejectPress}
          disabled={submitting}
        >
          <IconIon
            name="close-circle"
            size={rpx(36)}
            color="#ee0a24"
            style={styles.rejectBtnIcon}
          />
          <Text style={styles.rejectBtnText}>{t('approval.detail.rejectBtn')}</Text>
        </Pressable>
        <Pressable
          style={[styles.approveBtn, submitting && styles.approveBtnDisabled]}
          onPress={onApprovePress}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <IconIon
                name="checkmark-circle"
                size={rpx(36)}
                color="#fff"
                style={styles.approveBtnIcon}
              />
              <Text style={styles.approveBtnText}>{t('approval.detail.agreeBtn')}</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}
