import React from 'react';
import { View, Pressable } from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';

interface OnlineInviteSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}

export function OnlineInviteSearchBar({ value, onChangeText, placeholder }: OnlineInviteSearchBarProps) {
  return (
    <View style={onlineInviteStyles.searchWrap}>
      <IconFA name="search" size={18} color={Theme.textSecondary} style={onlineInviteStyles.searchIcon} />
      <SafeTextInput
        style={onlineInviteStyles.searchInput}
        placeholder={placeholder}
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
