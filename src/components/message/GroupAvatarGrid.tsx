/**
 * 群聊九宫格头像
 */
import React from 'react';
import { View, Text, Image } from 'react-native';
import { messageStyles } from './MessageStyles';

export interface GroupAvatarSlot {
  uri?: string;
  letter: string;
}

export interface GroupAvatarGridProps {
  slots: GroupAvatarSlot[];
}

export function GroupAvatarGrid({ slots }: GroupAvatarGridProps) {
  const displaySlots = slots.slice(0, 9);
  return (
    <View style={messageStyles.groupAvatarGrid}>
      {displaySlots.map((slot, idx) => (
        <View key={idx} style={messageStyles.groupAvatarSlot}>
          {slot.uri ? (
            <Image source={{ uri: slot.uri }} style={messageStyles.groupAvatarSlotImg} />
          ) : (
            <View style={messageStyles.groupAvatarSlotLetter}>
              <Text style={messageStyles.groupAvatarSlotLetterText}>{slot.letter}</Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
