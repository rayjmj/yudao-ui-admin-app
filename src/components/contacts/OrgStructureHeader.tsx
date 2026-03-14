import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { orgStructureStyles } from '@/src/features/contacts/orgStructureStyles';

type Props = {
  onBack: () => void;
  topInset: number;
};

export function OrgStructureHeader({ onBack, topInset }: Props) {
  const { t } = useTranslation();
  const s = orgStructureStyles;
  return (
    <View style={[s.header, { paddingTop: topInset }]}>
      <View style={s.headerInner}>
        <TouchableOpacity
          onPress={onBack}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={s.backBtn}
        >
          <Text style={s.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('contacts.orgStructure')}</Text>
        <View style={s.backBtn} />
      </View>
    </View>
  );
}
