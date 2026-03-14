import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { rpx } from '@/constants/theme';
import { selectReceiversStyles } from '@/src/features/report/selectReceiversStyles';

type Props = {
  selectedCount: number;
  onConfirm: () => void;
  bottomInset: number;
};

export function SelectReceiversFooter({ selectedCount, onConfirm, bottomInset }: Props) {
  const { t } = useTranslation();
  const s = selectReceiversStyles;
  return (
    <View style={[s.footer, { paddingBottom: Math.max(bottomInset, rpx(24)) }]}>
      <Pressable style={s.confirmBtn} onPress={onConfirm}>
        <Text style={s.confirmBtnText}>{t('common.confirmSelect', { count: selectedCount })}</Text>
      </Pressable>
    </View>
  );
}
