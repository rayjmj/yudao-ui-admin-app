/**
 * 在线会议详情：数据获取、用户补全、操作
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Alert, Platform } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { getMeeting, cancelMeeting, getMeetingToken, type MeetingResp } from '@/src/services/meeting/online';
import { getUser } from '@/src/services/systemUser';
import { setStringAsync } from '@/src/platform/clipboard';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { confirmReplaceAndStartMeeting, willShowConflictModal, isSameMeetingOrCall, isInConflictModalCooldown, DISMISS_COOLDOWN_MS } from '@/src/utils/meetingConflict';
import { isPlaceholderName, formatDateTimeFull, getMeetingDuration, isMeetingExpired } from '@/src/features/meeting/onlineDetailUtils';
import { useJoinCallCooldown } from '@/src/hooks/useJoinCallCooldown';

export function useOnlineMeetingDetail(meetingId: number, inviterId: number) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const meetingCtx = useMeetingContextOptional();
  const [meeting, setMeeting] = useState<MeetingResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [enrichedNames, setEnrichedNames] = useState<Record<number, string>>({});
  const [participantsExpanded, setParticipantsExpanded] = useState(false);
  const [inviterName, setInviterName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstLoad = useRef(true);
  const [cooldownTick, setCooldownTick] = useState(0);
  const { startCooldown, frozen: joinFrozen } = useJoinCallCooldown();

  const minimalMeetingParams = useMemo(
    () => ({
      type: 'meeting' as const,
      meetingId: String(meetingId),
      roomName: '',
      token: '',
      serverUrl: '',
      mode: 'video' as const,
    }),
    [meetingId]
  );
  const joinDisabled =
    (Platform.OS as string) === 'harmony' &&
    !!meetingCtx?.state?.active &&
    !isSameMeetingOrCall(meetingCtx.state.params, minimalMeetingParams) &&
    isInConflictModalCooldown();
  useEffect(() => {
    if (!joinDisabled) return;
    const t = setTimeout(() => setCooldownTick((c) => c + 1), DISMISS_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [joinDisabled]);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const fetchDetail = useCallback(async () => {
    if (!meetingId) {
      setLoading(false);
      return;
    }
    try {
      const data = await getMeeting(meetingId);
      setMeeting(data);

      const idsToEnrich = new Set<number>();
      if (data.organizerId && isPlaceholderName(data.organizerName)) {
        idsToEnrich.add(data.organizerId);
      }
      (data.participants ?? []).forEach((p) => {
        if (p.userId && isPlaceholderName(p.userName)) idsToEnrich.add(p.userId);
      });
      if (inviterId && inviterId > 0) idsToEnrich.add(inviterId);
      if (idsToEnrich.size === 0) return;

      const results = await Promise.allSettled(
        Array.from(idsToEnrich).map((uid) => getUser(uid))
      );
      const next: Record<number, string> = {};
      results.forEach((r, i) => {
        const uid = Array.from(idsToEnrich)[i];
        if (r.status === 'fulfilled' && r.value) {
          next[uid] = r.value.nickname || r.value.username || '';
        }
      });
      setEnrichedNames((prev) => ({ ...prev, ...next }));
      if (inviterId && inviterId > 0) {
        setInviterName(next[inviterId] || null);
      }
    } catch {
      Alert.alert(t('common.tip'), t('meeting.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [meetingId, inviterId, t]);

  useEffect(() => {
    fetchDetail();
    isFirstLoad.current = false;
  }, [fetchDetail]);

  useFocusEffect(
    useCallback(() => {
      if (!isFirstLoad.current) {
        fetchDetail();
      }
    }, [fetchDetail])
  );

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return t('im.meetingStatusScheduled');
      case 'ONGOING': return t('im.meetingStatusOngoing');
      case 'ENDED': return t('im.meetingStatusEnded');
      case 'CANCELLED': return t('im.meetingStatusCancelled');
      default: return status;
    }
  };

  const handleJoin = useCallback(async () => {
    if (!meetingId || joining) return;
    // 已在同一会议中：不展开、不结束，保持小窗和当前页面，避免小窗被意外关闭
    const current = meetingCtx?.state;
    if (current?.active && current?.params?.type === 'meeting' && String(current.params?.meetingId) === String(meetingId)) {
      if ((Platform.OS as string) === 'harmony') {
        showToast(t('im.alreadyInMeeting'));
        startCooldown();
      } else {
        Alert.alert('', t('im.alreadyInMeeting'));
      }
      return;
    }
    setJoining(true);
    try {
      const resp = await getMeetingToken(meetingId);
      const params = {
        type: 'meeting' as const,
        meetingId: String(meetingId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: 'video' as const,
        title: meeting?.title ?? '',
      };
      if ((Platform.OS as string) === 'harmony' && willShowConflictModal(meetingCtx, params)) {
        startCooldown();
      }
      await confirmReplaceAndStartMeeting(meetingCtx, params, t);
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.meetingStartFailed'));
    } finally {
      setJoining(false);
    }
  }, [meetingId, joining, meeting, meetingCtx, t, showToast, startCooldown]);

  const handleCancel = useCallback(() => {
    Alert.alert(t('common.tip'), t('im.confirmCancelMeeting'), [
      { text: t('meeting.cancelNo'), style: 'cancel' },
      {
        text: t('meeting.confirmCancel'),
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelMeeting(meetingId);
            Alert.alert('', t('im.meetingCancelled'));
            fetchDetail();
          } catch (e) {
            Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
          }
        },
      },
    ]);
  }, [meetingId, fetchDetail, t]);

  const handleViewSummary = useCallback(() => {
    router.push({ pathname: '/meeting/online-summary', params: { id: String(meetingId) } });
  }, [meetingId, router]);

  const meetingLink = meetingId ? ExpoLinking.createURL('meeting/online-detail', { queryParams: { id: String(meetingId) } }) : '';

  const handleCopyInvitation = useCallback(async () => {
    if (!meeting) return;
    const msg = [
      meeting.title,
      `${formatDateTimeFull(meeting.startTime)} – ${formatDateTimeFull(meeting.endTime)}`,
      `${t('im.meetingNumber')}: ${meetingId}`,
      `${t('im.meetingLink')}: ${meetingLink}`,
    ].join('\n');
    try {
      await setStringAsync(msg);
      Alert.alert('', t('im.linkCopied'));
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    }
  }, [meeting, meetingId, meetingLink, t]);

  const duration = meeting ? getMeetingDuration(meeting) : '';
  const expired = meeting ? isMeetingExpired(meeting) : false;
  const effectiveStatus =
    expired && (meeting?.status === 'SCHEDULED' || meeting?.status === 'ONGOING')
      ? 'ENDED'
      : meeting?.status ?? '';
  const canJoin = !expired && (meeting?.status === 'SCHEDULED' || meeting?.status === 'ONGOING');
  const canCancel = !expired && meeting?.status === 'SCHEDULED';

  return {
    meeting,
    loading,
    joining,
    toastMessage,
    joinFrozen,
    joinDisabled,
    enrichedNames,
    participantsExpanded,
    setParticipantsExpanded,
    inviterName,
    duration,
    canJoin,
    canCancel,
    effectiveStatus,
    getStatusLabel,
    formatDateTime: formatDateTimeFull,
    handleJoin,
    handleCancel,
    handleViewSummary,
    handleCopyInvitation,
  };
}
