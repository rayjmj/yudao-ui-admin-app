import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import type { SystemUserVO } from '@/src/services/systemUser';
import type { DeptSection } from '@/src/features/userSelect';
import { getPostName } from '@/src/features/userSelect';
import { selectReceiversStyles } from '@/src/features/report/selectReceiversStyles';

type Props = {
  section: DeptSection;
  selectedIds: Set<number>;
  postMap: Map<number | string, string>;
  employeeLabel: string;
  onToggle: (user: SystemUserVO) => void;
};

export function SelectReceiversSection({
  section,
  selectedIds,
  postMap,
  employeeLabel,
  onToggle,
}: Props) {
  const s = selectReceiversStyles;
  return (
    <View>
      <View style={s.deptHeader}>
        <Text style={s.deptName}>{section.deptName}</Text>
      </View>
      {section.users.map((u) => {
        const checked = selectedIds.has(u.id);
        const postLabel = getPostName(postMap, u.postIds, employeeLabel);
        return (
          <Pressable key={u.id} style={s.userRow} onPress={() => onToggle(u)}>
            {u.avatar ? (
              <Image source={{ uri: u.avatar }} style={s.userAvatar} />
            ) : (
              <View style={[s.userAvatar, s.userAvatarPlaceholder]}>
                <Text style={s.userAvatarText}>{(u.nickname || u.username || '?')[0]}</Text>
              </View>
            )}
            <View style={s.userInfo}>
              <Text style={s.userName}>{u.nickname || u.username}</Text>
              <Text style={s.userMeta}>{postLabel}</Text>
            </View>
            <View style={[s.checkbox, checked && s.checkboxChecked]}>
              {checked ? <IconFA name="check" size={14} color="#fff" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
