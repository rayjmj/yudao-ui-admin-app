/**
 * 写汇报 — 底部按钮区（保存草稿 / 提交）
 */
import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rpx } from '@/constants/theme';
import { reportCreateStyles } from '@/src/features/report/createStyles';

type Props = {
  submitting: boolean;
  onSaveDraft: () => void;
  onSubmit: () => void;
};

export function ReportCreateFooter({ submitting, onSaveDraft, onSubmit }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View style={[reportCreateStyles.footer, { paddingBottom: Math.max(insets.bottom, rpx(24)) }]}>
      <Pressable
        style={[reportCreateStyles.btn, reportCreateStyles.draftBtn]}
        onPress={onSaveDraft}
        disabled={submitting}
      >
        <Text style={reportCreateStyles.draftBtnText}>{t('report.saveDraft')}</Text>
      </Pressable>
      <Pressable
        style={[reportCreateStyles.btn, reportCreateStyles.submitBtn]}
        onPress={onSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={reportCreateStyles.submitBtnText}>{t('report.submit')}</Text>
        )}
      </Pressable>
    </View>
  );
}
