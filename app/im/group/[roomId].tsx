/**
 * 群聊信息页 — 成员网格、群聊名称/公告/备注、查找、免打扰/置顶/保存到通讯录、本群昵称、解散/退出
 */
import React from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Switch } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import { useGroupInfo } from '@/src/hooks/im/useGroupInfo';
import { GroupInfoHeader } from '@/src/components/im/GroupInfoHeader';
import { GroupInfoMemberGrid } from '@/src/components/im/GroupInfoMemberGrid';
import { GroupInfoEditModal } from '@/src/components/im/GroupInfoEditModal';
import { groupInfoStyles as s } from '@/src/components/im/GroupInfoStyles';
import {
  GROUP_SCREEN_WIDTH,
  MEMBER_GRID_COLS,
  MEMBER_AVATAR_SIZE,
  SECTION_MARGIN,
} from '@/src/features/im/groupConstants';

export default function GroupInfoScreen() {
  const { t } = useTranslation();
  const { roomId, name: initialName } = useAppLocalSearchParams<{ roomId: string; name?: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  const g = useGroupInfo(roomId, initialName);

  if (!roomId) {
    return (
      <View style={s.page}>
        <Text style={s.errorText}>{t('im.missingRoomInfo')}</Text>
      </View>
    );
  }

  const cellWidth = (GROUP_SCREEN_WIDTH - SECTION_MARGIN * 2 - rpx(24) * (MEMBER_GRID_COLS - 1)) / MEMBER_GRID_COLS;
  const avatarSize = Math.min(cellWidth, MEMBER_AVATAR_SIZE);

  return (
    <View style={s.page}>
      <GroupInfoHeader
        memberCount={g.members.length}
        onBack={() => router.back()}
        onSearch={g.openGroupMemberSearch}
        t={t}
        paddingTop={insets.top}
      />

      {g.loading ? (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Theme.primaryBlue} />
        </View>
      ) : (
        <ScrollView
          style={s.scroll}
          contentContainerStyle={[s.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          <GroupInfoMemberGrid
            members={g.members}
            membersExpanded={g.membersExpanded}
            onToggleExpand={() => g.setMembersExpanded((e) => !e)}
            onAddMember={() => router.push(`/im/group/add-members/${roomId}`)}
            memberDisplayName={g.memberDisplayName}
            memberAvatar={g.memberAvatar}
            cellWidth={cellWidth}
            avatarSize={avatarSize}
            roomId={roomId}
            displayName={g.displayName}
            t={t}
            router={router}
          />

          <View style={s.section}>
            <Pressable style={[s.row, s.rowBorder]} onPress={g.openRenameModal} disabled={g.renaming}>
              <Text style={s.rowLabel}>{t('im.groupNameLabel')}</Text>
              <Text style={s.rowValue} numberOfLines={1}>{g.displayName}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
            <Pressable style={[s.row, s.rowBorder]} onPress={g.openAnnouncementModal}>
              <Text style={s.rowLabel}>{t('im.groupAnnouncement')}</Text>
              <Text style={[s.rowValue, !g.announcement && { color: '#c0c0c0' }]} numberOfLines={1}>
                {g.announcement || t('im.notSet')}
              </Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
            <Pressable style={s.row} onPress={g.openRemarkModal}>
              <Text style={s.rowLabel}>{t('im.remarkLabel')}</Text>
              <Text style={[s.rowValue, !g.remark && { color: '#c0c0c0' }]} numberOfLines={1}>
                {g.remark || t('im.notSet')}
              </Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          <View style={s.section}>
            <Pressable style={s.row} onPress={g.openFindInChat}>
              <Text style={s.rowLabel}>{t('im.findChatContent')}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          <View style={s.section}>
            <View style={s.row}>
              <Text style={s.rowLabel}>{t('im.muteNotifications')}</Text>
              <Switch
                value={g.mute}
                onValueChange={g.onMuteChange}
                trackColor={{ false: '#e0e0e0', true: '#95EC69' }}
                thumbColor="#fff"
              />
            </View>
          </View>

          <View style={s.section}>
            <View style={[s.row, s.rowBorder]}>
              <Text style={s.rowLabel}>{t('im.pinChat')}</Text>
              <Switch
                value={g.pin}
                onValueChange={g.onPinChange}
                trackColor={{ false: '#e0e0e0', true: '#95EC69' }}
                thumbColor="#fff"
              />
            </View>
            <View style={s.row}>
              <Text style={s.rowLabel}>{t('im.saveToContacts')}</Text>
              <Switch
                value={g.saveToContacts}
                onValueChange={g.onSaveToContactsChange}
                trackColor={{ false: '#e0e0e0', true: '#95EC69' }}
                thumbColor="#fff"
              />
            </View>
          </View>

          <View style={s.section}>
            <Pressable style={s.row} onPress={g.openNicknameModal}>
              <Text style={s.rowLabel}>{t('im.myNicknameInGroup')}</Text>
              <Text style={s.rowValue}>{g.myNicknameInGroup || g.myNickname}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          <View style={s.section}>
            {g.isCreator === true ? (
              <Pressable style={s.dangerRow} onPress={g.onDissolve}>
                <Text style={s.dangerText}>{t('im.dissolveGroup')}</Text>
              </Pressable>
            ) : (
              <Pressable style={s.dangerRow} onPress={g.onLeave}>
                <Text style={s.dangerText}>{t('im.leaveGroup')}</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      )}

      <GroupInfoEditModal
        visible={g.renameModalVisible}
        title={t('im.editGroupName')}
        value={g.editName}
        onChangeText={g.setEditName}
        placeholder={t('im.groupNamePlaceholder')}
        onConfirm={g.submitRename}
        onCancel={() => g.setRenameModalVisible(false)}
        cancelText={t('common.cancel')}
        confirmText={t('common.confirm')}
      />
      <GroupInfoEditModal
        visible={g.remarkModalVisible}
        title={t('im.remarkLabel')}
        value={g.editRemark}
        onChangeText={g.setEditRemark}
        placeholder={t('meeting.remarkPlaceholder')}
        onConfirm={g.submitRemark}
        onCancel={() => g.setRemarkModalVisible(false)}
        cancelText={t('common.cancel')}
        confirmText={t('common.confirm')}
      />
      <GroupInfoEditModal
        visible={g.nicknameModalVisible}
        title={t('im.myNicknameInGroup')}
        value={g.editMyNickname}
        onChangeText={g.setEditMyNickname}
        placeholder={t('im.myNicknamePlaceholder')}
        onConfirm={g.submitNickname}
        onCancel={() => g.setNicknameModalVisible(false)}
        cancelText={t('common.cancel')}
        confirmText={t('common.confirm')}
      />
      <GroupInfoEditModal
        visible={g.announcementModalVisible}
        title={t('im.groupAnnouncement')}
        value={g.editAnnouncement}
        onChangeText={g.setEditAnnouncement}
        placeholder={t('im.announcementPlaceholder')}
        onConfirm={g.submitAnnouncement}
        onCancel={() => g.setAnnouncementModalVisible(false)}
        multiline
        minHeight={80}
        cancelText={t('common.cancel')}
        confirmText={t('common.confirm')}
      />
    </View>
  );
}
