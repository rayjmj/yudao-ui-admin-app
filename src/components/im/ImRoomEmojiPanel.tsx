/**
 * IM 聊天室表情面板
 */
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { EMOJI_LIST } from '@/src/features/im/roomConstants';
import { imRoomStyles as s } from './ImRoomStyles';

export interface ImRoomEmojiPanelProps {
  onEmojiPress: (emoji: string) => void;
  paddingBottom?: number;
}

export function ImRoomEmojiPanel({ onEmojiPress, paddingBottom = 16 }: ImRoomEmojiPanelProps) {
  return (
    <View style={[s.emojiPanel, { paddingBottom }]}>
      <ScrollView
        style={s.emojiScroll}
        contentContainerStyle={s.emojiGrid}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {EMOJI_LIST.map((emoji, index) => (
          <TouchableOpacity
            key={`${emoji}-${index}`}
            style={s.emojiItem}
            onPress={() => onEmojiPress(emoji)}
            activeOpacity={0.5}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={s.emojiChar}>{emoji}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
