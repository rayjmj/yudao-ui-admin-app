import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import type { SystemUserVO } from '@/src/services/systemUser';
import { contactsStyles } from '@/src/features/contacts';

type ContactUserRowProps = {
  user: SystemUserVO;
  postName: string;
  onPress: (user: SystemUserVO) => void;
};

export function ContactUserRow({ user, postName, onPress }: ContactUserRowProps) {
  return (
    <Pressable style={contactsStyles.userRow} onPress={() => onPress(user)}>
      {user.avatar ? (
        <Image source={{ uri: user.avatar }} style={contactsStyles.userAvatar} />
      ) : (
        <View style={[contactsStyles.userAvatar, contactsStyles.userAvatarPlaceholder]}>
          <Text style={contactsStyles.userAvatarText}>
            {(user.nickname || user.username || '?')[0]}
          </Text>
        </View>
      )}
      <View style={contactsStyles.userInfo}>
        <Text style={contactsStyles.userName}>{user.nickname || user.username}</Text>
        <Text style={contactsStyles.userMeta}>{postName}</Text>
      </View>
    </Pressable>
  );
}
