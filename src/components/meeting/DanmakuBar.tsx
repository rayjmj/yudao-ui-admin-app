import React from 'react';
import { View, Text } from 'react-native';
import type { MeetingChatMessageResp } from '@/src/services/meeting/online';
import { MeetingStyles } from './MeetingStyles';

interface DanmakuBarProps {
  message: MeetingChatMessageResp | null;
  bottom: number;
}

export function DanmakuBar({ message, bottom }: DanmakuBarProps) {
  if (!message) return null;
  return (
    <View style={[MeetingStyles.danmakuBar, { bottom }]}>
      <View style={MeetingStyles.danmakuRow}>
        <Text style={MeetingStyles.danmakuSender}>
          {message.senderName || String(message.senderId)}:
        </Text>
        <Text style={MeetingStyles.danmakuText} numberOfLines={1}>
          {message.content}
        </Text>
      </View>
    </View>
  );
}
