import React from 'react';
import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { selectReceiversStyles } from '@/src/features/report/selectReceiversStyles';

type Props = {
  value: string;
  onChangeText: (v: string) => void;
};

export function SelectReceiversSearchBar({ value, onChangeText }: Props) {
  const { t } = useTranslation();
  const s = selectReceiversStyles;
  return (
    <View style={s.searchWrap}>
      <IconFA name="search" size={18} color={Theme.textSecondary} style={s.searchIcon} />
      <SafeTextInput
        style={s.searchInput}
        placeholder={t('common.searchByName')}
        placeholderTextColor={Theme.textPlaceholder}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <IconFA name="times-circle" size={18} color={Theme.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}
