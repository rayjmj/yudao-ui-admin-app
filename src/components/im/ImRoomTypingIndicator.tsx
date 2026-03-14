import React from 'react';
import { View, Text } from 'react-native';
import { imRoomStyles as s } from './ImRoomStyles';

interface ImRoomTypingIndicatorProps {
  typingUsername: string;
  t: (key: string, opts?: Record<string, string>) => string;
}

export function ImRoomTypingIndicator({ typingUsername, t }: ImRoomTypingIndicatorProps) {
  return (
    <View style={s.typingWrap}>
      <Text style={s.typingText}>{t('im.typingFormat', { name: typingUsername })}</Text>
    </View>
  );
}
