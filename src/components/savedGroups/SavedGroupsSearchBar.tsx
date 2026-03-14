/**
 * 已保存群聊搜索框
 */
import React from 'react';
import { View, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { savedGroupsStyles } from '@/src/features/savedGroups/savedGroupsStyles';

interface SavedGroupsSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
}

export function SavedGroupsSearchBar({ value, onChangeText }: SavedGroupsSearchBarProps) {
  const { t } = useTranslation();
  return (
    <View style={savedGroupsStyles.searchWrap}>
      <IconIon
        name="search-outline"
        size={20}
        color={Theme.textPlaceholder}
        style={savedGroupsStyles.searchIcon}
      />
      <TextInput
        style={savedGroupsStyles.searchInput}
        placeholder={t('search.placeholder')}
        placeholderTextColor={Theme.textPlaceholder}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
    </View>
  );
}
