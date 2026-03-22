/**
 * 群聊信息页数据与操作
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import {
  getGroupMembers,
  getGroupDisplayNames,
  getGroupInfo,
  getRcToken,
  getGroupUserSettings,
  getSavedGroupRooms,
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
import { getMemberDisplayName, getMemberAvatar } from '@/src/features/im/groupUtils';

type Member = { _id: string; username?: string; name?: string };

export function useGroupInfo(roomId: string | undefined, initialName?: string) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());

  const [displayName, setDisplayName] = useState(initialName || t('im.defaultGroupName'));
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [isCreator, setIsCreator] = useState<boolean | null>(null);
  const [mute, setMute] = useState(false);
  const [pin, setPin] = useState(false);
  const [saveToContacts, setSaveToContacts] = useState(false);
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

  const load = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    setIsCreator(null);
    try {
      const [namesRes, membersRes, groupInfo, token, settings, savedRooms, ann] = await Promise.all([
        getGroupDisplayNames([roomId]),
        getGroupMembers(roomId),
        getGroupInfo(roomId),
        getRcToken(),
        getGroupUserSettings(roomId),
        getSavedGroupRooms(),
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
        setRemark(settings.remark ?? '');
        setMyNicknameInGroup(settings.myNickname ?? '');
      }
      setSaveToContacts(savedRooms.some((s) => s.rid === roomId));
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

  const memberDisplayName = useCallback(
    (m: Member) => getMemberDisplayName(m, userMapRef.current, t('common.unknown')),
    [t]
  );

  const memberAvatar = useCallback((m: Member) => getMemberAvatar(m, userMapRef.current), []);

  const myNickname = useMemo(
    () => getCachedUserProfile()?.nickname || getCachedUserProfile()?.username || t('im.me'),
    [t]
  );

  const persistSettings = useCallback(
    async (next: { mute: boolean; pin: boolean; saveToContacts: boolean; remark: string; myNickname: string }) => {
      if (!roomId) return;
      const ok = await saveGroupUserSettings(roomId, next);
      if (!ok) {
        Alert.alert(t('common.error'), t('im.settingSaveFailed'));
        // 回滚 UI 状态
        load();
        return;
      }
      await saveRoomSettingsOverride(roomId, { pin: next.pin, mute: next.mute });
    },
    [roomId, t, load]
  );

  const openRenameModal = useCallback(() => {
    setEditName(displayName);
    setRenameModalVisible(true);
  }, [displayName]);

  const submitRename = useCallback(async () => {
    const v = editName.trim();
    if (!v) return;
    setRenaming(true);
    setRenameModalVisible(false);
    const ok = await renameGroup(roomId!, v);
    setRenaming(false);
    if (ok) setDisplayName(v);
    else Alert.alert(t('common.tip'), t('im.renameFailed'));
  }, [editName, roomId, t]);

  const onDissolve = useCallback(() => {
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
  }, [roomId, router, t]);

  const onLeave = useCallback(() => {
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
  }, [roomId, router, t]);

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

  const openRemarkModal = useCallback(() => {
    setEditRemark(remark);
    setRemarkModalVisible(true);
  }, [remark]);

  const submitRemark = useCallback(async () => {
    const v = editRemark.trim();
    setRemarkModalVisible(false);
    setRemark(v);
    await persistSettings({ mute, pin, saveToContacts, remark: v, myNickname: myNicknameInGroup });
  }, [editRemark, mute, pin, saveToContacts, myNicknameInGroup, persistSettings]);

  const openNicknameModal = useCallback(() => {
    setEditMyNickname(myNicknameInGroup || myNickname);
    setNicknameModalVisible(true);
  }, [myNicknameInGroup, myNickname]);

  const submitNickname = useCallback(async () => {
    const v = editMyNickname.trim();
    setNicknameModalVisible(false);
    setMyNicknameInGroup(v);
    await persistSettings({ mute, pin, saveToContacts, remark, myNickname: v });
  }, [editMyNickname, mute, pin, saveToContacts, remark, persistSettings]);

  const openAnnouncementModal = useCallback(() => {
    setEditAnnouncement(announcement);
    setAnnouncementModalVisible(true);
  }, [announcement]);

  const submitAnnouncement = useCallback(async () => {
    setAnnouncementModalVisible(false);
    const v = editAnnouncement.trim();
    const ok = await setGroupAnnouncement(roomId!, v);
    if (ok) setAnnouncement(v);
    else Alert.alert(t('common.tip'), t('im.setFailed'));
  }, [editAnnouncement, roomId, t]);

  const openFindInChat = useCallback(() => {
    router.push({
      pathname: '/im/search-in-room',
      params: { roomId: roomId!, roomType: 'p', name: displayName },
    } as any);
  }, [roomId, displayName, router]);

  const openGroupMemberSearch = useCallback(() => {
    router.push({ pathname: '/im/group-search-members', params: { roomId: roomId! } } as any);
  }, [roomId, router]);

  return {
    displayName,
    members,
    loading,
    renaming,
    isCreator,
    mute,
    pin,
    saveToContacts,
    remark,
    myNicknameInGroup,
    myNickname,
    announcement,
    membersExpanded,
    setMembersExpanded,
    memberDisplayName,
    memberAvatar,
    // modals
    renameModalVisible,
    setRenameModalVisible,
    editName,
    setEditName,
    submitRename,
    remarkModalVisible,
    setRemarkModalVisible,
    editRemark,
    setEditRemark,
    submitRemark,
    nicknameModalVisible,
    setNicknameModalVisible,
    editMyNickname,
    setEditMyNickname,
    submitNickname,
    announcementModalVisible,
    setAnnouncementModalVisible,
    editAnnouncement,
    setEditAnnouncement,
    submitAnnouncement,
    // actions
    openRenameModal,
    openRemarkModal,
    openNicknameModal,
    openAnnouncementModal,
    openFindInChat,
    openGroupMemberSearch,
    onMuteChange,
    onPinChange,
    onSaveToContactsChange,
    onDissolve,
    onLeave,
  };
}
