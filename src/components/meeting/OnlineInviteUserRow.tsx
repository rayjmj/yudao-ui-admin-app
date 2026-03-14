import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import type { SystemUserVO } from '@/src/services/systemUser';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';

interface OnlineInviteUserRowProps {
  user: SystemUserVO;
  checked: boolean;
  isExisting: boolean;
  metaText: string;
  onPress: () => void;
}

export function OnlineInviteUserRow({
  user,
  checked,
  isExisting,
  metaText,
  onPress,
}: OnlineInviteUserRowProps) {
  return (
    <Pressable
      style={[onlineInviteStyles.userRow, isExisting && onlineInviteStyles.userRowDisabled]}
      onPress={onPress}
      disabled={isExisting}
    >
      {user.avatar ? (
        <Image source={{ uri: user.avatar }} style={onlineInviteStyles.userAvatar} />
      ) : (
        <View style={[onlineInviteStyles.userAvatar, onlineInviteStyles.userAvatarPlaceholder]}>
          <Text style={onlineInviteStyles.userAvatarText}>
            {(user.nickname || user.username || '?')[0]}
          </Text>
        </View>
      )}
      <View style={onlineInviteStyles.userInfo}>
        <Text style={onlineInviteStyles.userName}>{user.nickname || user.username}</Text>
        <Text style={onlineInviteStyles.userMeta}>{metaText}</Text>
      </View>
      {!isExisting && (
        <View style={[onlineInviteStyles.checkbox, checked && onlineInviteStyles.checkboxChecked]}>
          {checked ? <IconFA name="check" size={14} color="#fff" /> : null}
        </View>
      )}
    </Pressable>
  );
}
