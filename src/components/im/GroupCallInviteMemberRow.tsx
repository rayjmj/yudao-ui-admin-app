import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { groupCallInviteStyles } from '@/src/features/im/groupCallInviteStyles';
import type { MemberItem } from '@/src/features/im/groupCallInviteConstants';

interface GroupCallInviteMemberRowProps {
  item: MemberItem;
  isSelected: boolean;
  avatarUri?: string;
  onPress: () => void;
}

export function GroupCallInviteMemberRow({
  item,
  isSelected,
  avatarUri,
  onPress,
}: GroupCallInviteMemberRowProps) {
  return (
    <Pressable style={groupCallInviteStyles.memberRow} onPress={onPress}>
      <View style={[groupCallInviteStyles.checkbox, isSelected && groupCallInviteStyles.checkboxSelected]}>
        {isSelected && <IconIon name="checkmark" size={14} color="#fff" />}
      </View>
      {avatarUri ? (
        <Image source={{ uri: avatarUri }} style={groupCallInviteStyles.avatar} />
      ) : (
        <View style={[groupCallInviteStyles.avatar, groupCallInviteStyles.avatarPlaceholder]}>
          <IconIon name="person" size={20} color="#fff" />
        </View>
      )}
      <Text style={groupCallInviteStyles.memberName} numberOfLines={1}>
        {item.nickname}
      </Text>
    </Pressable>
  );
}
