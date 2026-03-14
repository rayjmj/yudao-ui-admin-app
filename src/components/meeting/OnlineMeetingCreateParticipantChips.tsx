/**
 * 创建在线会议 — 参会人员多选展示
 */
import React from 'react';
import { View, Text, Image, Pressable, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { MEETING_BLUE } from '@/src/features/meeting/onlineCreateConstants';
import { onlineCreateStyles as s } from '@/src/features/meeting/onlineCreateStyles';
import type { SystemUserVO } from '@/src/services/systemUser';

type Props = {
  selectedUsers: SystemUserVO[];
  onToggleUser: (id: number) => void;
  onOpenPicker: () => void;
  addLabel: string;
};

export function OnlineMeetingCreateParticipantChips({
  selectedUsers,
  onToggleUser,
  onOpenPicker,
  addLabel,
}: Props) {
  if (selectedUsers.length > 0) {
    return (
      <View style={s.chipContainer}>
        {selectedUsers.map((u) => (
          <View key={u.id} style={s.chip}>
            {u.avatar ? (
              <Image source={{ uri: u.avatar }} style={s.chipAvatar} />
            ) : (
              <View style={[s.chipAvatar, s.chipAvatarPlaceholder]}>
                <Text style={s.chipAvatarText}>{(u.nickname || u.username || '?')[0]}</Text>
              </View>
            )}
            <Text style={s.chipName} numberOfLines={1}>{u.nickname || u.username}</Text>
            <TouchableOpacity onPress={() => onToggleUser(u.id)} hitSlop={8}>
              <IconIon name="close-circle" size={16} color="#bbb" />
            </TouchableOpacity>
          </View>
        ))}
        <TouchableOpacity style={s.addChip} onPress={onOpenPicker} activeOpacity={0.6}>
          <IconIon name="add" size={20} color={MEETING_BLUE} />
        </TouchableOpacity>
      </View>
    );
  }
  return (
    <Pressable style={s.emptyParticipants} onPress={onOpenPicker}>
      <IconIon name="people-outline" size={24} color="#ccc" />
      <Text style={s.emptyParticipantsText}>{addLabel}</Text>
    </Pressable>
  );
}
