import React from 'react';
import { View, Pressable, Text, ActivityIndicator } from 'react-native';
import { Theme } from '@/constants/theme';
import { rpx } from '@/constants/theme';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { reportDetailStyles } from '@/src/features/report/detailStyles';

interface ReportCommentInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  disabled: boolean;
  submitting: boolean;
  bottomInset: number;
  t: (key: string) => string;
}

export function ReportCommentInput({
  value,
  onChangeText,
  onSend,
  disabled,
  submitting,
  bottomInset,
  t,
}: ReportCommentInputProps) {
  return (
    <View
      style={[
        reportDetailStyles.commentInputBar,
        { paddingBottom: Math.max(bottomInset, rpx(16)) },
      ]}
    >
      <SafeTextInput
        style={reportDetailStyles.commentInput}
        placeholder={t('report.writeComment')}
        placeholderTextColor={Theme.textPlaceholder}
        value={value}
        onChangeText={onChangeText}
      />
      <Pressable
        style={[reportDetailStyles.sendBtn, !value.trim() && reportDetailStyles.sendBtnDisabled]}
        onPress={onSend}
        disabled={disabled || submitting}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={reportDetailStyles.sendBtnText}>{t('report.send')}</Text>
        )}
      </Pressable>
    </View>
  );
}
