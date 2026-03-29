import React from 'react';
import { View, Text, Pressable, Image, LayoutAnimation } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import type { DeptTreeNode } from '@/src/services/dept';
import type { SystemUserVO } from '@/src/services/systemUser';
import { getPostName } from '@/src/features/userSelect';
import { orgStructureStyles } from '@/src/features/contacts/orgStructureStyles';
import { avatarColor } from '@/src/features/im/roomUtils';

type Props = {
  node: DeptTreeNode;
  depth: number;
  expanded: Set<number>;
  usersByDept: Record<number, SystemUserVO[]>;
  postMap: Map<number | string, string>;
  employeeLabel: string;
  onToggle: (id: number) => void;
  onUserPress: (userId: number) => void;
};

function getDeptTotalCount(
  node: DeptTreeNode,
  usersByDept: Record<number, SystemUserVO[]>
): number {
  const direct = (usersByDept[node.id] ?? []).length;
  const childTotal = node.children.reduce(
    (sum, child) => sum + getDeptTotalCount(child, usersByDept),
    0
  );
  return direct + childTotal;
}

export function OrgStructureDeptNode({
  node,
  depth,
  expanded,
  usersByDept,
  postMap,
  employeeLabel,
  onToggle,
  onUserPress,
}: Props) {
  const { t } = useTranslation();
  const s = orgStructureStyles;
  const isExpanded = expanded.has(node.id);
  const hasChildren = node.children.length > 0;
  const users = usersByDept[node.id] ?? [];
  const hasUsers = users.length > 0;
  const showExpand = hasChildren || hasUsers;
  const totalCount = getDeptTotalCount(node, usersByDept);
  const paddingLeft = rpx(24) + depth * rpx(32);

  const handleToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggle(node.id);
  };

  return (
    <View key={node.id} style={s.deptBlock}>
      <Pressable
        style={[s.deptRow, { paddingLeft }]}
        onPress={() => showExpand && handleToggle()}
      >
        {showExpand ? (
          <IconIon
            name={isExpanded ? 'chevron-down' : 'chevron-forward'}
            size={rpx(24)}
            color={Theme.textPlaceholder}
            style={s.deptChevron}
          />
        ) : (
          <View style={s.deptChevronPlaceholder} />
        )}
        <Text style={s.deptName} numberOfLines={1}>
          {node.name}
        </Text>
        {totalCount > 0 && (
          <View style={s.deptCountBadge}>
            <Text style={s.deptCountText}>{t('contacts.countPeople', { n: totalCount })}</Text>
          </View>
        )}
      </Pressable>
      {isExpanded && hasUsers && (
        <View style={s.userList}>
          {users
            .sort((a, b) =>
              (a.nickname || a.username || '').localeCompare(
                b.nickname || b.username || '',
                'zh-Hans'
              )
            )
            .map((u) => {
              const displayName = u.nickname || u.username || '?';
              const bgColor = avatarColor(displayName);
              const userPaddingLeft = rpx(24) + (depth + 1) * rpx(32);
              return (
                <Pressable
                  key={u.id}
                  style={[s.userRow, { paddingLeft: userPaddingLeft }]}
                  onPress={() => onUserPress(u.id)}
                >
                  {u.avatar ? (
                    <Image source={{ uri: u.avatar }} style={s.userAvatar} />
                  ) : (
                    <View style={[s.userAvatar, s.userAvatarPlaceholder, { backgroundColor: bgColor }]}>
                      <Text style={s.userAvatarText}>
                        {displayName.charAt(0)}
                      </Text>
                    </View>
                  )}
                  <View style={s.userInfo}>
                    <Text style={s.userName}>{displayName}</Text>
                    <Text style={s.userMeta}>
                      {getPostName(postMap, u.postIds, employeeLabel)}
                    </Text>
                  </View>
                  <IconIon name="chevron-forward" size={rpx(20)} color={Theme.textPlaceholder} />
                </Pressable>
              );
            })}
        </View>
      )}
      {isExpanded && node.children.map((child) => (
        <OrgStructureDeptNode
          key={child.id}
          node={child}
          depth={depth + 1}
          expanded={expanded}
          usersByDept={usersByDept}
          postMap={postMap}
          employeeLabel={employeeLabel}
          onToggle={onToggle}
          onUserPress={onUserPress}
        />
      ))}
    </View>
  );
}
