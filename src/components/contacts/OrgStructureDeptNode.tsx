import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import type { DeptTreeNode } from '@/src/services/dept';
import type { SystemUserVO } from '@/src/services/systemUser';
import { getPostName } from '@/src/features/userSelect';
import { orgStructureStyles } from '@/src/features/contacts/orgStructureStyles';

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
  const userListMarginLeft = rpx(24) + depth * rpx(32) + rpx(32);

  return (
    <View key={node.id} style={s.deptBlock}>
      <Pressable
        style={[s.deptRow, { paddingLeft }]}
        onPress={() => showExpand && onToggle(node.id)}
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
        <View style={s.deptIconWrapColored}>
          <IconFA name="sitemap" size={rpx(40)} color="#7B68EE" />
        </View>
        <Text style={s.deptName} numberOfLines={1}>
          {node.name}
        </Text>
        {totalCount > 0 && (
          <Text style={s.deptCount}>{t('contacts.countPeople', { n: totalCount })}</Text>
        )}
      </Pressable>
      {isExpanded && hasUsers && (
        <View style={[s.userList, { marginLeft: userListMarginLeft }]}>
          {users
            .sort((a, b) =>
              (a.nickname || a.username || '').localeCompare(
                b.nickname || b.username || '',
                'zh-Hans'
              )
            )
            .map((u) => (
              <Pressable
                key={u.id}
                style={[s.userRow, { paddingLeft: rpx(36) }]}
                onPress={() => onUserPress(u.id)}
              >
                {u.avatar ? (
                  <Image source={{ uri: u.avatar }} style={s.userAvatar} />
                ) : (
                  <View style={[s.userAvatar, s.userAvatarPlaceholder]}>
                    <Text style={s.userAvatarText}>
                      {(u.nickname || u.username || '?').charAt(0)}
                    </Text>
                  </View>
                )}
                <View style={s.userInfo}>
                  <Text style={s.userName}>{u.nickname || u.username}</Text>
                  <Text style={s.userMeta}>
                    {getPostName(postMap, u.postIds, employeeLabel)}
                  </Text>
                </View>
                <IconIon name="chevron-forward" size={rpx(20)} color={Theme.textPlaceholder} />
              </Pressable>
            ))}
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
