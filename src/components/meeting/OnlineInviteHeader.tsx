import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';

interface OnlineInviteHeaderProps {
  onBack: () => void;
  title: string;
  paddingTop?: number;
}

export function OnlineInviteHeader({ onBack, title, paddingTop }: OnlineInviteHeaderProps) {
  return (
    <View style={[onlineInviteStyles.header, paddingTop != null && { paddingTop }]}>
      <View style={onlineInviteStyles.headerInner}>
        <TouchableOpacity onPress={onBack} activeOpacity={0.5} style={onlineInviteStyles.backBtn}>
          <Text style={onlineInviteStyles.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={onlineInviteStyles.headerTitle}>{title}</Text>
        <View style={onlineInviteStyles.backBtn} />
      </View>
    </View>
  );
}
