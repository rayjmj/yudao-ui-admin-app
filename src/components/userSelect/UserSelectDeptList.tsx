import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UserSelectRow } from './UserSelectRow';
import type { DeptSection } from '@/src/features/userSelect/userSelectUtils';
import type { SystemUserVO } from '@/src/services/systemUser';

type RowStyles = {
  deptHeader: object;
  deptName: object;
  emptyWrap: object;
  emptyText: object;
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
  sections: DeptSection[];
  selectedIds: Set<number>;
  getPostLabel: (user: SystemUserVO) => string;
  onToggle: (user: SystemUserVO) => void;
  styles: RowStyles;
  emptyText: string;
};

export function UserSelectDeptList({
  sections,
  selectedIds,
  getPostLabel,
  onToggle,
  styles: s,
  emptyText,
}: Props) {
  const { t } = useTranslation();

  if (sections.length === 0) {
    return (
      <View style={s.emptyWrap}>
        <Text style={s.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  return (
    <>
      {sections.map((section) => (
        <View key={section.deptId}>
          <View style={s.deptHeader}>
            <Text style={s.deptName}>{section.deptName}</Text>
          </View>
          {section.users.map((u) => (
            <UserSelectRow
              key={u.id}
              user={u}
              checked={selectedIds.has(u.id)}
              postLabel={getPostLabel(u)}
              onPress={() => onToggle(u)}
              styles={s}
            />
          ))}
        </View>
      ))}
    </>
  );
}
