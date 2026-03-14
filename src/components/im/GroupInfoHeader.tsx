/**
 * 群聊信息页头部
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { groupInfoStyles as s } from './GroupInfoStyles';

interface GroupInfoHeaderProps {
  memberCount: number;
  onBack: () => void;
  onSearch: () => void;
  t: (key: string, opts?: { n?: number }) => string;
  paddingTop?: number;
}

export function GroupInfoHeader({ memberCount, onBack, onSearch, t, paddingTop }: GroupInfoHeaderProps) {
  return (
    <View style={[s.header, paddingTop != null && { paddingTop }]}>
      <TouchableOpacity onPress={onBack} style={s.headerBack}>
        <IconIon name="chevron-back" size={26} color="#000" />
      </TouchableOpacity>
      <Text style={s.headerTitle}>{t('im.chatInfoTitle', { n: memberCount })}</Text>
      <TouchableOpacity style={s.headerRight} onPress={onSearch}>
        <IconIon name="search-outline" size={24} color="#000" />
      </TouchableOpacity>
    </View>
  );
}
