/**
 * 已保存群聊页头
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { savedGroupsStyles } from '@/src/features/savedGroups/savedGroupsStyles';

interface SavedGroupsHeaderProps {
  paddingTop: number;
}

export function SavedGroupsHeader({ paddingTop }: SavedGroupsHeaderProps) {
  const { t } = useTranslation();
  const router = useAppRouter();
  return (
    <View style={[savedGroupsStyles.header, { paddingTop }]}>
      <Pressable onPress={() => router.back()} style={savedGroupsStyles.headerBack}>
        <IconIon name="chevron-back" size={26} color="#000" />
      </Pressable>
      <Text style={savedGroupsStyles.headerTitle}>{t('contacts.savedGroups')}</Text>
    </View>
  );
}
