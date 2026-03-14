/**
 * 写汇报 — 汇报对象选择块
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { reportCreateStyles } from '@/src/features/report/createStyles';

type Receiver = { id: number; name: string };

type Props = {
  receiverList: Receiver[];
  onPress: () => void;
};

export function ReportCreateReceiverBlock({ receiverList, onPress }: Props) {
  const { t } = useTranslation();

  return (
    <View style={reportCreateStyles.fieldItem}>
      <Text style={reportCreateStyles.fieldLabel}>
        {t('report.receiverLabel')} <Text style={reportCreateStyles.required}>*</Text>
      </Text>
      <Pressable style={reportCreateStyles.receiverBlock} onPress={onPress}>
        {receiverList.length > 0 ? (
          <Text style={reportCreateStyles.receiverNames} numberOfLines={2}>
            {receiverList.map((r) => r.name).join('、')}
          </Text>
        ) : (
          <Text style={reportCreateStyles.receiverPlaceholder}>{t('report.selectFromContacts')}</Text>
        )}
        <IconFA name="angle-right" size={16} color={Theme.textSecondary} />
      </Pressable>
    </View>
  );
}
