/**
 * 已保存群聊列表项：九宫格头像 + 群名称
 */
import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { savedGroupsStyles } from '@/src/features/savedGroups/savedGroupsStyles';

interface SavedGroupsRowProps {
  displayName: string;
  avatarList?: Array<{ uri?: string; letter: string }>;
  onPress: () => void;
}

export function SavedGroupsRow({ displayName, avatarList, onPress }: SavedGroupsRowProps) {
  const hasGrid = (avatarList?.length ?? 0) > 0;
  return (
    <Pressable style={savedGroupsStyles.row} onPress={onPress}>
      <View style={savedGroupsStyles.avatarWrap}>
        {hasGrid ? (
          <View style={savedGroupsStyles.groupAvatarGrid}>
            {avatarList!.slice(0, 9).map((slot, idx) => (
              <View key={idx} style={savedGroupsStyles.groupAvatarSlot}>
                {slot.uri ? (
                  <Image source={{ uri: slot.uri }} style={savedGroupsStyles.groupAvatarSlotImg} />
                ) : (
                  <View style={savedGroupsStyles.groupAvatarSlotLetter}>
                    <Text style={savedGroupsStyles.groupAvatarSlotLetterText}>{slot.letter}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        ) : (
          <View style={savedGroupsStyles.avatarPlaceholder}>
            <Text style={savedGroupsStyles.avatarPlaceholderLetter}>{(displayName || '?')[0]}</Text>
          </View>
        )}
      </View>
      <Text style={savedGroupsStyles.rowName} numberOfLines={1}>
        {displayName}
      </Text>
    </Pressable>
  );
}
