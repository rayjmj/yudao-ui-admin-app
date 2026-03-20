/**
 * IM 聊天室通话相关 Handlers
 * 发起 1v1 通话时发送乐观更新，使「语音通话 / xxx 发起」卡片立即出现在会话中
 */
import { useCallback } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import i18n from 'i18next';
import { startCall } from '@/src/services/im/imCall';
import { sendCustomMessage } from '@/src/services/im/rocketChat';
import type { RcMessage } from '@/src/services/im/rocketChat';
import { joinGroupCall } from '@/src/services/meeting/online';
import { getCachedUserProfile } from '@/src/store/userProfile';
import { getUserId } from '@/src/store/auth';
import { confirmReplaceAndStartMeeting } from '@/src/utils/meetingConflict';
import { saveRecentSent } from '@/src/utils/imRecentSent';
import type { Router } from '@/src/platform/useAppRouter';
import type { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

export interface IncomingGroupCallData {
  callId: number;
  mode: 'audio' | 'video';
  callerName: string;
}

export interface UseImRoomCallHandlersParams {
  effectiveRoomId: string | null;
  otherUserId?: string;
  headerName: string;
  meetingCtx: ReturnType<typeof useMeetingContextOptional>;
  setShowPanel: (v: boolean) => void;
  setShowCallTypeSheet: (v: boolean) => void;
  setCallStarting: (v: boolean) => void;
  joiningGroupCall: boolean;
  setJoiningGroupCall: (v: boolean) => void;
  endedCallIds: Set<number>;
  incomingGroupCallData: IncomingGroupCallData | null;
  setIncomingGroupCallData: (v: IncomingGroupCallData | null) => void;
  t: (key: string) => string;
  router: Router;
}

export interface UseImRoomCallHandlersResult {
  handleStartCall: (mode: 'audio' | 'video') => Promise<void>;
  handleJoinGroupCall: (callId: number, mode: 'audio' | 'video') => Promise<void>;
  handleOpenGroupCallInvite: (mode: 'audio' | 'video') => void;
  handleStartMeeting: () => void;
  handleOpenCallTypeSheet: () => void;
  handleJoinFromBanner: () => Promise<void>;
}

export function useImRoomCallHandlers({
  effectiveRoomId,
  otherUserId,
  headerName,
  meetingCtx,
  setShowPanel,
  setShowCallTypeSheet,
  setCallStarting,
  joiningGroupCall,
  setJoiningGroupCall,
  endedCallIds,
  incomingGroupCallData,
  setIncomingGroupCallData,
  t,
  router,
}: UseImRoomCallHandlersParams): UseImRoomCallHandlersResult {
  const handleOpenCallTypeSheet = useCallback(() => {
    setShowPanel(false);
    setShowCallTypeSheet(true);
  }, [setShowPanel, setShowCallTypeSheet]);

  const handleOpenGroupCallInvite = useCallback(
    (mode: 'audio' | 'video') => {
      setShowPanel(false);
      setShowCallTypeSheet(false);
      if (!effectiveRoomId || effectiveRoomId === 'new') return;
      router.push({
        pathname: '/im/group-call-invite',
        params: {
          roomId: effectiveRoomId,
          roomName: headerName,
          mode,
        },
      });
    },
    [effectiveRoomId, headerName, router, setShowPanel, setShowCallTypeSheet]
  );

  const handleStartMeeting = useCallback(() => {
    setShowPanel(false);
    router.push({
      pathname: '/meeting/online-create',
      params: { conversationRid: effectiveRoomId || '', conversationName: headerName },
    });
  }, [effectiveRoomId, headerName, router, setShowPanel]);

  const handleStartCall = useCallback(
    async (mode: 'audio' | 'video') => {
      if (!effectiveRoomId || effectiveRoomId === 'new' || !otherUserId) return;
      setShowCallTypeSheet(false);
      setCallStarting(true);
      try {
        const resp = await startCall(effectiveRoomId, Number(otherUserId), mode);
        const profile = getCachedUserProfile();
        const callerId = getUserId() ?? 0;
        const callerName = profile?.nickname || profile?.username || '';

        // 乐观更新：先插入「语音通话 / xxx 发起」到会话，再发服务端，与 call_ended 一致
        const optimisticMsg: RcMessage = {
          _id: `opt-call-started-${resp.callId}-${Date.now()}`,
          msg: resp.mode === 'video' ? i18n.t('im.videoCallMsg') : i18n.t('im.voiceCallMsg'),
          ts: new Date().toISOString(),
          t: 'call_started',
          extra: {
            callId: resp.callId,
            roomName: resp.roomName,
            mode: resp.mode,
            callerName,
            callerId,
            serverUrl: resp.serverUrl,
          },
          u: {
            _id: String(callerId),
            username: `yu_${callerId}`,
            name: callerName || undefined,
          },
        };
        try {
          DeviceEventEmitter.emit('ImRoomOptimisticCallStarted', {
            conversationId: effectiveRoomId,
            message: optimisticMsg,
          });
        } catch {
          // 忽略事件发送失败，不影响通话流程
        }

        // 更新消息列表预览：通话进行中时不要显示「暂无消息」
        saveRecentSent(
          effectiveRoomId,
          optimisticMsg.msg || (resp.mode === 'video' ? i18n.t('im.videoCallMsg') : i18n.t('im.voiceCallMsg')),
          optimisticMsg.ts,
          'call'
        )
          .then(() => {
            DeviceEventEmitter.emit('ImRecentSentChanged', { rid: effectiveRoomId });
          })
          .catch(() => {});

        sendCustomMessage(effectiveRoomId, 'call_started', '', {
          callId: resp.callId,
          roomName: resp.roomName,
          mode: resp.mode,
          callerName,
          callerId,
          serverUrl: resp.serverUrl,
        }).catch(() => {});

        const params = {
          type: 'call' as const,
          callId: String(resp.callId),
          roomName: resp.roomName,
          token: resp.token,
          serverUrl: resp.serverUrl,
          mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
          otherName: headerName,
          conversationId: effectiveRoomId,
        };
        await confirmReplaceAndStartMeeting(meetingCtx, params, t);
      } catch (e) {
        const msg = e instanceof Error ? e.message : t('im.callStartFailed');
        Alert.alert(t('common.tip'), msg);
      } finally {
        setCallStarting(false);
      }
    },
    [effectiveRoomId, otherUserId, headerName, meetingCtx, t, setShowCallTypeSheet, setCallStarting]
  );

  const handleJoinGroupCall = useCallback(
    async (callId: number, mode: 'audio' | 'video') => {
      if (callId <= 0 || joiningGroupCall) return;
      if (endedCallIds.has(callId)) {
        Alert.alert(t('common.tip'), t('im.groupCallAlreadyEnded'));
        return;
      }
      // 从卡片加入前先清空会议/通话 overlay 状态，避免上次小窗挂断后残留 active/minimized 导致只展开不重连、界面卡死只显小窗
      meetingCtx?.endMeeting();
      setJoiningGroupCall(true);
      try {
        const resp = await joinGroupCall(callId);
        const params = {
          type: 'call' as const,
          callId: String(resp.callId),
          roomName: resp.roomName,
          token: resp.token,
          serverUrl: resp.serverUrl,
          mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
          otherName: headerName,
          isGroupCall: 'true',
          conversationId: effectiveRoomId || '',
        };
        await confirmReplaceAndStartMeeting(meetingCtx, params, t);
      } catch {
        Alert.alert(t('common.tip'), t('im.groupCallAlreadyEnded'));
      } finally {
        setJoiningGroupCall(false);
      }
    },
    [joiningGroupCall, headerName, meetingCtx, t, effectiveRoomId, endedCallIds, setJoiningGroupCall]
  );

  const handleJoinFromBanner = useCallback(async () => {
    if (!incomingGroupCallData) return;
    const { callId } = incomingGroupCallData;
    setIncomingGroupCallData(null);
    meetingCtx?.endMeeting();
    setJoiningGroupCall(true);
    try {
      const resp = await joinGroupCall(callId);
      const params = {
        type: 'call' as const,
        callId: String(resp.callId),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: (resp.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video',
        otherName: headerName,
        isGroupCall: 'true',
        conversationId: effectiveRoomId || '',
      };
      await confirmReplaceAndStartMeeting(meetingCtx, params, t);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('im.callStartFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setJoiningGroupCall(false);
    }
  }, [incomingGroupCallData, headerName, effectiveRoomId, meetingCtx, t, setIncomingGroupCallData, setJoiningGroupCall]);

  return {
    handleStartCall,
    handleJoinGroupCall,
    handleOpenGroupCallInvite,
    handleStartMeeting,
    handleOpenCallTypeSheet,
    handleJoinFromBanner,
  };
}
