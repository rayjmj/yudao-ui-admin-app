/**
 * 群聊信息页成员网格
 */
import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { groupInfoStyles as s } from './GroupInfoStyles';
import { MEMBER_COLLAPSE_THRESHOLD } from '@/src/features/im/groupConstants';

type Member = { _id: string; username?: string; name?: string };

interface GroupInfoMemberGridProps {
  members: Member[];
  membersExpanded: boolean;
  onToggleExpand: () => void;
  onAddMember: () => void;
  memberDisplayName: (m: Member) => string;
  memberAvatar: (m: Member) => string | undefined;
  cellWidth: number;
  avatarSize: number;
  roomId: string;
  displayName: string;
  t: (key: string, opts?: { n?: number }) => string;
  router: { push: (path: string | object) => void };
}

export function GroupInfoMemberGrid({
  members,
  membersExpanded,
  onToggleExpand,
  onAddMember,
  memberDisplayName,
  memberAvatar,
  cellWidth,
  avatarSize,
  roomId,
  displayName,
  t,
  router,
}: GroupInfoMemberGridProps) {
  const needFold = members.length > MEMBER_COLLAPSE_THRESHOLD;
  const displayList = needFold && !membersExpanded
    ? members.slice(0, MEMBER_COLLAPSE_THRESHOLD - 1)
    : members;

  return (
    <View style={s.section}>
      <View style={s.memberGrid}>
        {displayList.map((m) => {
          const rcUser = m.username || m.name || '';
          const yudaoId = rcUser.startsWith('yu_') ? parseInt(rcUser.slice(3), 10) : null;
          const canGoProfile = typeof yudaoId === 'number' && !Number.isNaN(yudaoId);
          const cell = (
            <View style={[s.memberCell, { width: cellWidth }]}>
              <View style={[s.memberAvatarWrap, { width: avatarSize, height: avatarSize }]}>
                {memberAvatar(m) ? (
                  <Image source={{ uri: memberAvatar(m) }} style={s.memberAvatar} />
                ) : (
                  <View style={s.memberAvatarPlaceholder}>
                    <Text style={[s.memberAvatarLetter, { fontSize: avatarSize * 0.4 }]}>
                      {(memberDisplayName(m) || '?').charAt(0)}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[s.memberName, { maxWidth: avatarSize + 20 }]} numberOfLines={1}>
                {memberDisplayName(m)}
              </Text>
            </View>
          );
          return (
            <View key={m._id}>
              {canGoProfile ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: `/contact-detail/${yudaoId}`,
                      params: { fromRoomId: roomId, fromRoomType: 'p', fromRoomName: displayName },
                    } as any)
                  }
                >
                  {cell}
                </Pressable>
              ) : (
                cell
              )}
            </View>
          );
        })}
        <Pressable
          style={[s.memberCell, s.memberAddCell, { width: cellWidth }]}
          onPress={onAddMember}
        >
          <View style={[s.memberAddBox, { width: avatarSize, height: avatarSize }]}>
            <IconIon name="add" size={avatarSize * 0.36} color="#888" />
          </View>
          <Text style={[s.memberName, { maxWidth: avatarSize + 20 }]}>{t('im.add')}</Text>
        </Pressable>
      </View>
      {needFold && (
        <Pressable style={s.moreMembersRow} onPress={onToggleExpand}>
          <Text style={s.moreMembersText}>
            {membersExpanded ? t('im.collapse') : t('im.moreMembers', { n: members.length })}
          </Text>
          <Text style={s.moreMembersLink}>{membersExpanded ? t('im.collapse') : t('im.expand')}</Text>
        </Pressable>
      )}
    </View>
  );
}
