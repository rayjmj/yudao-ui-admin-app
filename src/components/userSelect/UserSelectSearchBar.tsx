import React from 'react';
import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { searchBarStyles } from '@/src/features/userSelect/userSelectStyles';

type Props = {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
};

export function UserSelectSearchBar({ value, onChangeText, placeholder }: Props) {
  const { t } = useTranslation();
  const styles = searchBarStyles;
  return (
    <View style={styles.wrap}>
      <IconFA name="search" size={18} color={Theme.textSecondary} style={styles.icon} />
      <SafeTextInput
        style={styles.input}
        placeholder={placeholder ?? t('common.searchByName')}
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
