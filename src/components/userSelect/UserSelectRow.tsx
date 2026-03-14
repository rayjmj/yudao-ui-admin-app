import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import type { SystemUserVO } from '@/src/services/systemUser';

type RowStyles = {
  userRow: object;
  userAvatar: object;
  userAvatarPlaceholder: object;
  userAvatarText: object;
  userInfo: object;
  userName: object;
  userMeta: object;
  checkbox: object;
  checkboxChecked: object;
};

type Props = {
  user: SystemUserVO;
  checked: boolean;
  postLabel: string;
  onPress: () => void;
  styles: RowStyles;
};

export function UserSelectRow({ user, checked, postLabel, onPress, styles: s }: Props) {
  return (
    <Pressable style={s.userRow} onPress={onPress}>
      {user.avatar ? (
        <Image source={{ uri: user.avatar }} style={s.userAvatar} />
      ) : (
        <View style={[s.userAvatar, s.userAvatarPlaceholder]}>
          <Text style={s.userAvatarText}>{(user.nickname || user.username || '?')[0]}</Text>
        </View>
      )}
      <View style={s.userInfo}>
        <Text style={s.userName}>{user.nickname || user.username}</Text>
        <Text style={s.userMeta}>{postLabel}</Text>
      </View>
      <View style={[s.checkbox, checked && s.checkboxChecked]}>
        {checked ? <IconFA name="check" size={14} color="#fff" /> : null}
      </View>
    </Pressable>
  );
}
