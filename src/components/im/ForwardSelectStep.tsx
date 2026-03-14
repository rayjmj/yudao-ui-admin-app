/**
 * 转发页：选择成员步骤 — 用户列表 + 搜索
 */
import React from 'react';
import { View, Text, FlatList, Pressable, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { forwardStyles as s } from './ForwardStyles';
import { getPostName } from '@/src/features/im/forwardUtils';
import type { SystemUserVO } from '@/src/services/systemUser';
import { rpx } from '@/constants/theme';

export interface ForwardSelectStepProps {
  filtered: SystemUserVO[];
  selected: Set<number>;
  keyword: string;
  onKeywordChange: (v: string) => void;
  onToggle: (id: number) => void;
  postMap: Map<number | string, string>;
  unknownLabel: string;
}

export function ForwardSelectStep({
  filtered,
  selected,
  keyword,
  onKeywordChange,
  onToggle,
  postMap,
  unknownLabel,
}: ForwardSelectStepProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <>
      <View style={s.searchWrap}>
        <IconFA name="search" size={16} color={Theme.textPlaceholder} style={s.searchIcon} />
        <SafeTextInput
          style={s.searchInput}
          placeholder={t('group.searchMembers')}
          placeholderTextColor={Theme.textPlaceholder}
          value={keyword}
          onChangeText={onKeywordChange}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[s.listContent, { paddingBottom: insets.bottom + rpx(60) }]}
        ListEmptyComponent={<Text style={s.emptyText}>{t('group.emptyMembers')}</Text>}
        renderItem={({ item }) => {
          const checked = selected.has(item.id);
          const displayName = item.nickname || item.username || unknownLabel;
          return (
            <Pressable style={s.userRow} onPress={() => onToggle(item.id)}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={s.userAvatar} />
              ) : (
                <View style={[s.userAvatar, s.userAvatarPlaceholder]}>
                  <Text style={s.userAvatarText}>{String(displayName)[0]}</Text>
                </View>
              )}
              <View style={s.userInfo}>
                <Text style={s.userName}>{displayName}</Text>
                <Text style={s.userMeta}>{getPostName(postMap, item.postIds, t('common.employee'))}</Text>
              </View>
              <View style={[s.checkbox, checked && s.checkboxChecked]}>
                {checked && <IconFA name="check" size={12} color="#fff" />}
              </View>
            </Pressable>
          );
        }}
      />
    </>
  );
}
