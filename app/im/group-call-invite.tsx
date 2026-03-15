/**
 * 群通话邀请页 — 选择群成员后发起群语音通话（仅语音，无视频）
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
} from 'react-native';
import { StatusBar } from '@/src/platform/StatusBar';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useJoinCallCooldown } from '@/src/hooks/useJoinCallCooldown';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconIon } from '@/src/platform/IconIon';
import { startGroupCall } from '@/src/services/meeting/online';
import { sendCustomMessage } from '@/src/services/im/rocketChat';
import { confirmReplaceAndStartMeeting, willShowConflictModal, isInConflictModalCooldown, DISMISS_COOLDOWN_MS } from '@/src/utils/meetingConflict';
import { useGroupCallInvite } from '@/src/hooks/im/useGroupCallInvite';
import { GroupCallInviteMemberRow } from '@/src/components/im/GroupCallInviteMemberRow';
import { groupCallInviteStyles } from '@/src/features/im/groupCallInviteStyles';
import { Theme } from '@/constants/theme';

export default function GroupCallInviteScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{
    roomId: string;
    roomName?: string;
    mode?: string;
  }>();

  const roomId = params.roomId ?? '';
  const roomName = params.roomName ?? t('im.groupCall');
  const mode = 'audio' as const; // 群聊仅保留语音，不提供视频

  const {
    members,
    loading,
    selected,
    search,
    setSearch,
    starting,
    setStarting,
    toggleSelect,
    getAvatarUri,
  } = useGroupCallInvite(roomId);

  const { startCooldown, frozen: callFrozen } = useJoinCallCooldown();

  const startButtonDisabled =
    (Platform.OS as string) === 'harmony' &&
    !!meetingCtx?.state?.active &&
    isInConflictModalCooldown();
  const [, setCooldownTick] = useState(0);
  useEffect(() => {
    if (!startButtonDisabled) return;
    const t = setTimeout(() => setCooldownTick((c) => c + 1), DISMISS_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [startButtonDisabled]);

  const handleStart = useCallback(async () => {
    if (selected.size === 0) {
      Alert.alert(t('common.tip'), t('im.selectAtLeastOne'));
      return;
    }
    setStarting(true);
    try {
      meetingCtx?.endMeeting();
      await new Promise((r) => setTimeout(r, 120));
      const resp = await startGroupCall(roomId, mode);
      sendCustomMessage(roomId, 'group_call_started', '', {
        callId: resp.callId,
        roomName: resp.roomName,
        mode: resp.mode,
        serverUrl: resp.serverUrl,
      }).catch(() => {});
      const meetingParams = {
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
      if ((Platform.OS as string) === 'harmony' && willShowConflictModal(meetingCtx, meetingParams)) {
        startCooldown();
      }
      const replaced = await confirmReplaceAndStartMeeting(meetingCtx, meetingParams, t);
      if (replaced) {
        // 鸿蒙 RN Overlay：setState 后需等待 overlay 渲染完成再返回，否则直接返回聊天页看不到通话
        if ((Platform.OS as string) === 'harmony') {
          setTimeout(() => router.back(), 120);
        } else {
          router.back();
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('im.callStartFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setStarting(false);
    }
  }, [selected, roomId, mode, roomName, meetingCtx, t, setStarting, startCooldown]);

  const renderMember = useCallback(
    ({ item }: { item: import('@/src/features/im/groupCallInviteConstants').MemberItem }) => (
      <GroupCallInviteMemberRow
        item={item}
        isSelected={selected.has(item.rcId)}
        avatarUri={getAvatarUri(item.avatar)}
        onPress={() => toggleSelect(item.rcId)}
      />
    ),
    [selected, toggleSelect, getAvatarUri]
  );

  return (
    <View style={groupCallInviteStyles.container}>
      <View style={{ backgroundColor: '#fff', paddingTop: insets.top }}>
        <StatusBar style="dark" />
        <View style={groupCallInviteStyles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={groupCallInviteStyles.navBtn}>
            <Text style={groupCallInviteStyles.backArrow}>{'‹'}</Text>
          </Pressable>
          <Text style={groupCallInviteStyles.headerTitle}>{t('im.inviteToCall')}</Text>
          <View style={groupCallInviteStyles.headerPlaceholder} />
        </View>
      </View>

      <View style={groupCallInviteStyles.searchWrap}>
        <View style={groupCallInviteStyles.searchBar}>
          <IconIon name="search" size={18} color={Theme.textSecondary} />
          <SafeTextInput
            style={groupCallInviteStyles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder={t('im.searchMember')}
            placeholderTextColor={Theme.textPlaceholder}
            returnKeyType="search"
          />
        </View>
      </View>

      <View
        style={[
          groupCallInviteStyles.cardWrap,
          { paddingBottom: 68 + Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={[groupCallInviteStyles.card, { flex: 1 }]}>
          <Text style={groupCallInviteStyles.sectionTitle}>
            {t('im.groupMembers')}({members.length})
          </Text>
          {loading ? (
            <View style={[groupCallInviteStyles.center, { minHeight: 120 }]}>
              <ActivityIndicator size="large" color="#4096ff" />
            </View>
          ) : (
            <View style={groupCallInviteStyles.listInner}>
              <FlatList
                data={members}
                keyExtractor={(item) => item.rcId}
                renderItem={renderMember}
                contentContainerStyle={{ paddingBottom: 16 }}
                showsVerticalScrollIndicator={true}
              />
            </View>
          )}
        </View>
      </View>

      <View style={[groupCallInviteStyles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={[
            groupCallInviteStyles.startBtn,
            selected.size === 0 && groupCallInviteStyles.startBtnDisabled,
            (starting || callFrozen || startButtonDisabled) && groupCallInviteStyles.startBtnDisabled,
          ]}
          onPress={handleStart}
          disabled={selected.size === 0 || starting || callFrozen || startButtonDisabled}
        >
          {starting || callFrozen || startButtonDisabled ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <IconIon name="call" size={20} color="#fff" />
              <Text
                style={groupCallInviteStyles.startBtnText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {selected.size > 0
                  ? t('im.startCallWithSelected', { n: selected.size })
                  : t('im.voiceCall')}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

