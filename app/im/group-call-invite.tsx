/**
 * 群通话邀请页 — 选择群成员后发起群语音/视频通话
 * 仿微信「邀请加入通话」界面
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconIon } from '@/src/platform/IconIon';
import { getGroupMembers } from '@/src/services/im/rocketChat';
import { getSimpleUserList, type SystemUserVO } from '@/src/services/systemUser';
import { startGroupCall } from '@/src/services/meeting/online';
import { sendCustomMessage } from '@/src/services/im/rocketChat';
import { config } from '@/src/config';

interface MemberItem {
  rcId: string;
  rcUsername: string;
  rcName?: string;
  sysUserId?: number;
  nickname: string;
  avatar?: string;
}

export default function GroupCallInviteScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    roomId: string;
    roomName?: string;
    mode?: string;
  }>();

  const roomId = params.roomId ?? '';
  const roomName = params.roomName ?? t('im.groupCall');
  const mode = (params.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';

  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [starting, setStarting] = useState(false);
  const userMapRef = useRef<Map<number, SystemUserVO>>(new Map());

  useEffect(() => {
    (async () => {
      try {
        const [membersRes, userList] = await Promise.all([
          getGroupMembers(roomId, 'p'),
          getSimpleUserList(),
        ]);

        const umap = new Map<number, SystemUserVO>();
        userList.forEach((u) => umap.set(u.id, u));
        userMapRef.current = umap;

        const rawMembers =
          (membersRes?.members as Array<{
            _id?: string;
            username?: string;
            name?: string;
          }>) ?? [];

        const items: MemberItem[] = rawMembers.map((m) => {
          const rcUsername = m.username || '';
          let sysUserId: number | undefined;
          let nickname = m.name || rcUsername;
          let avatar: string | undefined;

          if (rcUsername.startsWith('yu_')) {
            const id = parseInt(rcUsername.substring(3), 10);
            if (!isNaN(id)) {
              sysUserId = id;
              const sysUser = umap.get(id);
              if (sysUser) {
                nickname = sysUser.nickname || sysUser.username || nickname;
                avatar = sysUser.avatar || undefined;
              }
            }
          }

          return {
            rcId: m._id ?? '',
            rcUsername,
            rcName: m.name,
            sysUserId,
            nickname,
            avatar,
          };
        });

        setMembers(items);
      } catch {
        setMembers([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [roomId]);

  const filteredMembers = useMemo(() => {
    if (!search.trim()) return members;
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) =>
        m.nickname.toLowerCase().includes(q) ||
        m.rcUsername.toLowerCase().includes(q) ||
        (m.rcName && m.rcName.toLowerCase().includes(q))
    );
  }, [members, search]);

  const toggleSelect = useCallback((rcId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rcId)) {
        next.delete(rcId);
      } else {
        next.add(rcId);
      }
      return next;
    });
  }, []);

  const handleStart = useCallback(async () => {
    if (selected.size === 0) {
      Alert.alert(t('common.tip'), t('im.selectAtLeastOne'));
      return;
    }
    setStarting(true);
    try {
      const resp = await startGroupCall(roomId, mode);
      sendCustomMessage(roomId, 'group_call_started', '', {
        callId: resp.callId,
        roomName: resp.roomName,
        mode: resp.mode,
        serverUrl: resp.serverUrl,
      }).catch(() => {});
      const params = {
        type: 'call' as const,
        callId: String(resp.callId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
        otherName: roomName,
        isGroupCall: 'true',
        conversationId: roomId,
      };
      meetingCtx?.startMeeting(params);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('im.callStartFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setStarting(false);
    }
  }, [selected, roomId, mode, roomName, router, t]);

  const getAvatarUri = (avatar?: string): string | undefined => {
    if (!avatar) return undefined;
    if (avatar.startsWith('http')) return avatar;
    return `${config.API_BASE_URL}${avatar}`;
  };

  const renderMember = useCallback(
    ({ item }: { item: MemberItem }) => {
      const isSelected = selected.has(item.rcId);
      const avatarUri = getAvatarUri(item.avatar);

      return (
        <Pressable style={styles.memberRow} onPress={() => toggleSelect(item.rcId)}>
          {/* Checkbox */}
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <IconIon name="checkmark" size={14} color="#fff" />}
          </View>

          {/* Avatar */}
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <IconIon name="person" size={20} color="#fff" />
            </View>
          )}

          {/* Name */}
          <Text style={styles.memberName} numberOfLines={1}>
            {item.nickname}
          </Text>
        </Pressable>
      );
    },
    [selected, toggleSelect]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerCancel}>{t('common.cancel')}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('im.inviteToCall')}</Text>
        <View style={{ width: 50 }} />
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <IconIon name="search" size={16} color="#999" />
          <SafeTextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder={t('im.searchMember')}
            placeholderTextColor="#999"
            returnKeyType="search"
          />
        </View>
      </View>

      {/* Section header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('im.groupMembers')}</Text>
      </View>

      {/* Member list */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#999" />
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.rcId}
          renderItem={renderMember}
          contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Bottom action */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={[
            styles.startBtn,
            selected.size === 0 && styles.startBtnDisabled,
            starting && styles.startBtnDisabled,
          ]}
          onPress={handleStart}
          disabled={selected.size === 0 || starting}
        >
          {starting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.startBtnText}>
              {selected.size > 0
                ? t('im.startCallWithSelected', { n: selected.size })
                : mode === 'video'
                  ? t('im.videoCall')
                  : t('im.voiceCall')}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#252836',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerCancel: {
    fontSize: 15,
    color: '#ccc',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#fff',
    padding: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sectionTitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '500',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#1890ff',
    borderColor: '#1890ff',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 6,
  },
  avatarPlaceholder: {
    backgroundColor: '#555',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#252836',
  },
  startBtn: {
    backgroundColor: '#27ae60',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  startBtnDisabled: {
    opacity: 0.4,
  },
  startBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
