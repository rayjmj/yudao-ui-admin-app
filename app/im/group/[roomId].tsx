/**
 * 群聊信息页 — 成员网格、群聊名称/公告/备注、查找、免打扰/置顶/保存到通讯录、本群昵称、解散/退出
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Image,
  Switch,
  Dimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';
import {
  getGroupMembers,
  getGroupDisplayNames,
  getGroupInfo,
  getRcToken,
  getGroupUserSettings,
  saveGroupUserSettings,
  saveRoomSettingsOverride,
  renameGroup,
  deleteGroup,
  leaveRoom,
  getGroupAnnouncement,
  setGroupAnnouncement,
} from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { getCachedUserProfile } from '@/src/store/userProfile';

const { width: SCREEN_W } = Dimensions.get('window');
const MEMBER_GRID_COLS = 6;
const MEMBER_COLLAPSE_THRESHOLD = 18; // 超过 18 人时折叠，前 17 个 + 第 18 位添加按钮
const MEMBER_AVATAR_SIZE = rpx(100);
const SECTION_MARGIN = rpx(24);
const SECTION_RADIUS = rpx(8);

export default function GroupInfoScreen() {
  const { t } = useTranslation();
  const { roomId, name: initialName } = useAppLocalSearchParams<{ roomId: string; name?: string }>();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState(initialName || t('im.defaultGroupName'));
  const [members, setMembers] = useState<Array<{ _id: string; username?: string; name?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [isCreator, setIsCreator] = useState<boolean | null>(null);
  const [mute, setMute] = useState(false);
  const [pin, setPin] = useState(false);
  const [saveToContacts, setSaveToContacts] = useState(true);
  const [remark, setRemark] = useState('');
  const [myNicknameInGroup, setMyNicknameInGroup] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [membersExpanded, setMembersExpanded] = useState(false);
  const [remarkModalVisible, setRemarkModalVisible] = useState(false);
  const [editRemark, setEditRemark] = useState('');
  const [nicknameModalVisible, setNicknameModalVisible] = useState(false);
  const [editMyNickname, setEditMyNickname] = useState('');
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());

  const load = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    setIsCreator(null);
    try {
      const [namesRes, membersRes, groupInfo, token, settings, ann] = await Promise.all([
        getGroupDisplayNames([roomId]),
        getGroupMembers(roomId),
        getGroupInfo(roomId),
        getRcToken(),
        getGroupUserSettings(roomId),
        getGroupAnnouncement(roomId),
      ]);
      if (namesRes[roomId]) setDisplayName(namesRes[roomId]);
      const rawMembers = (membersRes?.members as Array<{ _id?: string; username?: string; name?: string }>) ?? [];
      setMembers(rawMembers.map((m) => ({ _id: m._id ?? '', username: m.username, name: m.name })));
      const creatorId = groupInfo?.createdByUserId;
      if (creatorId != null && token?.userId != null) {
        setIsCreator(creatorId === token.userId);
      } else {
        setIsCreator(false);
      }
      if (settings) {
        setMute(settings.mute);
        setPin(settings.pin);
        setSaveToContacts(settings.saveToContacts);
        setRemark(settings.remark ?? '');
        setMyNicknameInGroup(settings.myNickname ?? '');
      }
      if (ann != null) setAnnouncement(ann);
    } catch {
      setIsCreator(false);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    load();
  }, [load]);

  useAppFocusEffect(
    useCallback(() => {
      if (roomId) load();
    }, [roomId, load])
  );

  useEffect(() => {
    getSimpleUserList().then((list) => {
      const map = new Map<number, SystemUserVO>();
      list.forEach((u) => map.set(u.id, u));
      userMapRef.current = map;
    });
  }, []);

  const memberDisplayName = useCallback((m: { username?: string; name?: string }) => {
    const u = m.username || m.name || '';
    if (u.startsWith('yu_')) {
      const id = parseInt(u.substring(3), 10);
      if (!isNaN(id)) {
        const user = userMapRef.current.get(id);
        if (user) return user.nickname || user.username || u;
      }
    }
    return m.name || m.username || t('common.unknown');
  }, [t]);

  const memberAvatar = useCallback((m: { username?: string; name?: string }) => {
    const u = m.username || m.name || '';
    if (u.startsWith('yu_')) {
      const id = parseInt(u.substring(3), 10);
      if (!isNaN(id)) return userMapRef.current.get(id)?.avatar;
    }
    return undefined;
  }, []);

  const openRenameModal = () => {
    setEditName(displayName);
    setRenameModalVisible(true);
  };

  const submitRename = async () => {
    const v = editName.trim();
    if (!v) return;
    setRenaming(true);
    setRenameModalVisible(false);
    const ok = await renameGroup(roomId!, v);
    setRenaming(false);
    if (ok) setDisplayName(v);
    else Alert.alert(t('common.tip'), t('im.renameFailed'));
  };

  const onDissolve = () => {
    Alert.alert(t('im.dissolveGroup'), t('im.dissolveConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('im.dissolve'),
        style: 'destructive',
        onPress: async () => {
          const ok = await deleteGroup(roomId!);
          if (ok) router.replace('/(tabs)/message');
          else Alert.alert(t('common.tip'), t('im.dissolveFailed'));
        },
      },
    ]);
  };

  const onLeave = () => {
    Alert.alert(t('im.leaveGroup'), t('im.leaveConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('im.leave'),
        style: 'destructive',
        onPress: async () => {
          const ok = await leaveRoom(roomId!, 'p');
          if (ok) router.replace('/(tabs)/message');
          else Alert.alert(t('common.tip'), t('im.leaveFailed'));
        },
      },
    ]);
  };

  const myNickname = useMemo(() => {
    const p = getCachedUserProfile();
    return p?.nickname || p?.username || t('im.me');
  }, [t]);

  const persistSettings = useCallback(
    async (next: { mute: boolean; pin: boolean; saveToContacts: boolean; remark: string; myNickname: string }) => {
      if (!roomId) return;
      await saveGroupUserSettings(roomId, {
        mute: next.mute,
        pin: next.pin,
        saveToContacts: next.saveToContacts,
        remark: next.remark,
        myNickname: next.myNickname,
      });
      await saveRoomSettingsOverride(roomId, { pin: next.pin, mute: next.mute });
    },
    [roomId]
  );

  const onMuteChange = useCallback(
    async (value: boolean) => {
      setMute(value);
      await persistSettings({ mute: value, pin, saveToContacts, remark, myNickname: myNicknameInGroup });
    },
    [pin, saveToContacts, remark, myNicknameInGroup, persistSettings]
  );

  const onPinChange = useCallback(
    async (value: boolean) => {
      setPin(value);
      await persistSettings({ mute, pin: value, saveToContacts, remark, myNickname: myNicknameInGroup });
    },
    [mute, saveToContacts, remark, myNicknameInGroup, persistSettings]
  );

  const onSaveToContactsChange = useCallback(
    async (value: boolean) => {
      setSaveToContacts(value);
      await persistSettings({ mute, pin, saveToContacts: value, remark, myNickname: myNicknameInGroup });
    },
    [mute, pin, remark, myNicknameInGroup, persistSettings]
  );

  const openRemarkModal = () => {
    setEditRemark(remark);
    setRemarkModalVisible(true);
  };
  const submitRemark = async () => {
    const v = editRemark.trim();
    setRemarkModalVisible(false);
    setRemark(v);
    await persistSettings({ mute, pin, saveToContacts, remark: v, myNickname: myNicknameInGroup });
  };

  const openNicknameModal = () => {
    setEditMyNickname(myNicknameInGroup || myNickname);
    setNicknameModalVisible(true);
  };
  const submitNickname = async () => {
    const v = editMyNickname.trim();
    setNicknameModalVisible(false);
    setMyNicknameInGroup(v);
    await persistSettings({ mute, pin, saveToContacts, remark, myNickname: v });
  };

  const openAnnouncementModal = () => {
    setEditAnnouncement(announcement);
    setAnnouncementModalVisible(true);
  };
  const submitAnnouncement = async () => {
    setAnnouncementModalVisible(false);
    const v = editAnnouncement.trim();
    const ok = await setGroupAnnouncement(roomId!, v);
    if (ok) setAnnouncement(v);
    else Alert.alert(t('common.tip'), t('im.setFailed'));
  };

  const openFindInChat = () => {
    router.push({
      pathname: '/im/search-in-room',
      params: { roomId: roomId!, roomType: 'p', name: displayName },
    } as any);
  };

  const openGroupMemberSearch = () => {
    router.push({ pathname: '/im/group-search-members', params: { roomId: roomId! } } as any);
  };

  if (!roomId) {
    return (
      <View style={styles.page}>
        <Text style={styles.errorText}>{t('im.missingRoomInfo')}</Text>
      </View>
    );
  }

  const cellWidth = (SCREEN_W - SECTION_MARGIN * 2 - rpx(24) * (MEMBER_GRID_COLS - 1)) / MEMBER_GRID_COLS;
  const avatarSize = Math.min(cellWidth, MEMBER_AVATAR_SIZE);

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <IconIon name="chevron-back" size={26} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('im.chatInfoTitle', { n: members.length })}</Text>
        <TouchableOpacity style={styles.headerRight} onPress={openGroupMemberSearch}>
          <IconIon name="search-outline" size={24} color="#000" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primaryBlue} />
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
          {/* 成员网格：超过 18 人折叠，第 18 位为添加群成员；支持展开/收起 */}
          <View style={styles.section}>
            <View style={styles.memberGrid}>
              {(() => {
                const needFold = members.length > MEMBER_COLLAPSE_THRESHOLD;
                const displayList = needFold && !membersExpanded
                  ? members.slice(0, MEMBER_COLLAPSE_THRESHOLD - 1)
                  : members;
                return (
                  <>
                    {displayList.map((m) => {
                      const rcUser = m.username || m.name || '';
                      const yudaoId = rcUser.startsWith('yu_') ? parseInt(rcUser.slice(3), 10) : null;
                      const canGoProfile = typeof yudaoId === 'number' && !Number.isNaN(yudaoId);
                      const cell = (
                        <View style={[styles.memberCell, { width: cellWidth }]}>
                          <View style={[styles.memberAvatarWrap, { width: avatarSize, height: avatarSize }]}>
                            {memberAvatar(m) ? (
                              <Image source={{ uri: memberAvatar(m) }} style={styles.memberAvatar} />
                            ) : (
                              <View style={styles.memberAvatarPlaceholder}>
                                <Text style={[styles.memberAvatarLetter, { fontSize: avatarSize * 0.4 }]}>{(memberDisplayName(m) || '?').charAt(0)}</Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.memberName, { maxWidth: avatarSize + 20 }]} numberOfLines={1}>{memberDisplayName(m)}</Text>
                        </View>
                      );
                      return (
                        <View key={m._id}>
                          {canGoProfile ? (
                            <Pressable onPress={() => router.push({ pathname: `/contact-detail/${yudaoId}`, params: { fromRoomId: roomId, fromRoomType: 'p', fromRoomName: displayName } })}>{cell}</Pressable>
                          ) : (
                            cell
                          )}
                        </View>
                      );
                    })}
                    <Pressable
                      style={[styles.memberCell, styles.memberAddCell, { width: cellWidth }]}
                      onPress={() => roomId && router.push(`/im/group/add-members/${roomId}`)}
                    >
                      <View style={[styles.memberAddBox, { width: avatarSize, height: avatarSize }]}>
                        <IconIon name="add" size={avatarSize * 0.36} color="#888" />
                      </View>
                      <Text style={[styles.memberName, { maxWidth: avatarSize + 20 }]}>{t('im.add')}</Text>
                    </Pressable>
                  </>
                );
              })()}
            </View>
            {members.length > MEMBER_COLLAPSE_THRESHOLD && (
              <Pressable
                style={styles.moreMembersRow}
                onPress={() => setMembersExpanded((e) => !e)}
              >
                <Text style={styles.moreMembersText}>
                  {membersExpanded ? t('im.collapse') : t('im.moreMembers', { n: members.length })}
                </Text>
                <Text style={styles.moreMembersLink}>{membersExpanded ? t('im.collapse') : t('im.expand')}</Text>
              </Pressable>
            )}
          </View>

          {/* 群聊名称、群公告、备注 */}
          <View style={styles.section}>
            <Pressable style={[styles.row, styles.rowBorder]} onPress={openRenameModal} disabled={renaming}>
              <Text style={styles.rowLabel}>{t('im.groupNameLabel')}</Text>
              <Text style={styles.rowValue} numberOfLines={1}>{displayName}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
            <Pressable style={[styles.row, styles.rowBorder]} onPress={openAnnouncementModal}>
              <Text style={styles.rowLabel}>{t('im.groupAnnouncement')}</Text>
              <Text style={[styles.rowValue, !announcement && { color: '#c0c0c0' }]} numberOfLines={1}>{announcement || t('im.notSet')}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
            <Pressable style={styles.row} onPress={openRemarkModal}>
              <Text style={styles.rowLabel}>{t('im.remarkLabel')}</Text>
              <Text style={[styles.rowValue, !remark && { color: '#c0c0c0' }]} numberOfLines={1}>{remark || t('im.notSet')}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          {/* 查找聊天内容 */}
          <View style={styles.section}>
            <Pressable style={styles.row} onPress={openFindInChat}>
              <Text style={styles.rowLabel}>{t('im.findChatContent')}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          {/* 消息免打扰 */}
          <View style={styles.section}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t('im.muteNotifications')}</Text>
              <Switch value={mute} onValueChange={onMuteChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
            </View>
          </View>

          {/* 置顶、保存到通讯录 */}
          <View style={styles.section}>
            <View style={[styles.row, styles.rowBorder]}>
              <Text style={styles.rowLabel}>{t('im.pinChat')}</Text>
              <Switch value={pin} onValueChange={onPinChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t('im.saveToContacts')}</Text>
              <Switch value={saveToContacts} onValueChange={onSaveToContactsChange} trackColor={{ false: '#e0e0e0', true: '#95EC69' }} thumbColor="#fff" />
            </View>
          </View>

          {/* 我在本群的昵称 */}
          <View style={styles.section}>
            <Pressable style={styles.row} onPress={openNicknameModal}>
              <Text style={styles.rowLabel}>{t('im.myNicknameInGroup')}</Text>
              <Text style={styles.rowValue}>{myNicknameInGroup || myNickname}</Text>
              <IconIon name="chevron-forward" size={18} color="#c0c0c0" />
            </Pressable>
          </View>

          {/* 解散/退出 */}
          <View style={styles.section}>
            {isCreator === true ? (
              <Pressable style={styles.dangerRow} onPress={onDissolve}>
                <Text style={styles.dangerText}>{t('im.dissolveGroup')}</Text>
              </Pressable>
            ) : (
              <Pressable style={styles.dangerRow} onPress={onLeave}>
                <Text style={styles.dangerText}>{t('im.leaveGroup')}</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      )}

      <Modal visible={renameModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setRenameModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>{t('im.editGroupName')}</Text>
              <SafeTextInput
                style={styles.modalInput}
                value={editName}
                onChangeText={setEditName}
                placeholder={t('im.groupNamePlaceholder')}
                placeholderTextColor="#999"
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.modalBtn} onPress={() => setRenameModalVisible(false)}>
                  <Text style={styles.modalBtnTextCancel}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable style={styles.modalBtn} onPress={submitRename}>
                  <Text style={styles.modalBtnTextOk}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      <Modal visible={remarkModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setRemarkModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>{t('im.remarkLabel')}</Text>
              <SafeTextInput
                style={styles.modalInput}
                value={editRemark}
                onChangeText={setEditRemark}
                placeholder={t('meeting.remarkPlaceholder')}
                placeholderTextColor="#999"
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.modalBtn} onPress={() => setRemarkModalVisible(false)}>
                  <Text style={styles.modalBtnTextCancel}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable style={styles.modalBtn} onPress={submitRemark}>
                  <Text style={styles.modalBtnTextOk}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      <Modal visible={nicknameModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setNicknameModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>{t('im.myNicknameInGroup')}</Text>
              <SafeTextInput
                style={styles.modalInput}
                value={editMyNickname}
                onChangeText={setEditMyNickname}
                placeholder={t('im.myNicknamePlaceholder')}
                placeholderTextColor="#999"
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.modalBtn} onPress={() => setNicknameModalVisible(false)}>
                  <Text style={styles.modalBtnTextCancel}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable style={styles.modalBtn} onPress={submitNickname}>
                  <Text style={styles.modalBtnTextOk}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      <Modal visible={announcementModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setAnnouncementModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>{t('im.groupAnnouncement')}</Text>
              <SafeTextInput
                style={[styles.modalInput, { minHeight: 80 }]}
                value={editAnnouncement}
                onChangeText={setEditAnnouncement}
                placeholder={t('im.announcementPlaceholder')}
                placeholderTextColor="#999"
                multiline
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.modalBtn} onPress={() => setAnnouncementModalVisible(false)}>
                  <Text style={styles.modalBtnTextCancel}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable style={styles.modalBtn} onPress={submitAnnouncement}>
                  <Text style={styles.modalBtnTextOk}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EDEDED' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 14, color: Theme.textSecondary, textAlign: 'center', marginTop: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  headerBack: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#000' },
  headerRight: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 12, paddingHorizontal: SECTION_MARGIN },
  section: {
    backgroundColor: '#fff',
    borderRadius: SECTION_RADIUS,
    marginBottom: 12,
    overflow: 'hidden',
  },
  memberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(12),
    gap: rpx(24),
  },
  memberCell: { alignItems: 'center' },
  memberAvatarWrap: {
    width: MEMBER_AVATAR_SIZE,
    height: MEMBER_AVATAR_SIZE,
    borderRadius: rpx(8),
    overflow: 'hidden',
    marginBottom: rpx(8),
  },
  memberAvatar: { width: '100%', height: '100%' },
  memberAvatarPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberAvatarLetter: { fontSize: rpx(40), color: '#666', fontWeight: '600' },
  memberName: { fontSize: rpx(24), color: '#333', maxWidth: MEMBER_AVATAR_SIZE + 20, textAlign: 'center' },
  memberAddCell: { justifyContent: 'flex-start' },
  memberAddBox: {
    width: MEMBER_AVATAR_SIZE,
    height: MEMBER_AVATAR_SIZE,
    borderRadius: rpx(8),
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#c0c0c0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rpx(8),
  },
  moreMembersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f0f0f0',
  },
  moreMembersText: { fontSize: rpx(28), color: '#333' },
  moreMembersLink: { fontSize: rpx(28), color: '#576B95' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(24),
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#f0f0f0' },
  rowLabel: { fontSize: rpx(30), color: '#000', flex: 1 },
  rowValue: { fontSize: rpx(28), color: '#888', marginRight: 8, maxWidth: '60%' },
  dangerRow: { paddingVertical: rpx(32), alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontSize: rpx(30), color: '#FA5151', fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalContent: { alignSelf: 'stretch' },
  modalBox: { backgroundColor: '#fff', borderRadius: 12, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#000', marginBottom: 16 },
  modalInput: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: '#000', marginBottom: 20 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  modalBtn: { paddingVertical: 8, paddingHorizontal: 16 },
  modalBtnTextCancel: { fontSize: 16, color: '#576B95' },
  modalBtnTextOk: { fontSize: 16, color: '#576B95', fontWeight: '600' },
});
