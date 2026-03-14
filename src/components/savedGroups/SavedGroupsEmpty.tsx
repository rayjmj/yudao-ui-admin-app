/**
 * 已保存群聊空状态
 */
import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { savedGroupsStyles } from '@/src/features/savedGroups/savedGroupsStyles';

interface SavedGroupsEmptyProps {
  hasKeyword: boolean;
}

export function SavedGroupsEmpty({ hasKeyword }: SavedGroupsEmptyProps) {
  const { t } = useTranslation();
  return (
    <View style={savedGroupsStyles.emptyWrap}>
      <Text style={savedGroupsStyles.emptyText}>
        {hasKeyword ? t('search.noResult') : t('contacts.savedGroupsEmpty')}
      </Text>
      <Text style={savedGroupsStyles.emptyHint}>
        {hasKeyword ? '' : t('contacts.savedGroupsEmptyHint')}
      </Text>
    </View>
  );
}
