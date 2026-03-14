/**
 * IM 聊天室群成员展示块
 */
import React from 'react';
import { View, Text } from 'react-native';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomMembersBlockProps {
  groupMemberNames: string[];
  t: (key: string, options?: Record<string, string>) => string;
}

export function ImRoomMembersBlock({ groupMemberNames, t }: ImRoomMembersBlockProps) {
  return (
    <View style={s.membersBlockTop}>
      <Text style={s.systemMsgText}>
        {t('im.groupMembersFormat', { names: groupMemberNames.join('、') })}
      </Text>
    </View>
  );
}
