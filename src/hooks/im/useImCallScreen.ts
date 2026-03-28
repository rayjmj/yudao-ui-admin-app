/**
 * IM 音视频通话主屏逻辑
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useRouter , useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useScreenAwake } from '@/src/hooks/meeting/useScreenAwake';
import { endCall } from '@/src/services/im/imCall';
import { leaveGroupCall } from '@/src/services/meeting/online';
import { endAllCallKitCalls } from '@/src/services/callKit';
import { sendCustomMessage, markRoomRead } from '@/src/services/im/rocketChat';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import {
  IS_HARMONY,
  LK_DISCONNECT_CLIENT_INITIATED,
  LK_DISCONNECT_LEAVE_REQUEST,
} from '@/src/features/im/callConstants';
import { toWsUrl, getLk, hashColor } from '@/src/features/im/callUtils';
import { createSafeRoom } from '@/src/features/meeting/roomUtils';

export type CallState = 'connecting' | 'ringing' | 'active' | 'ended';

export interface ImCallParams {
  callId: number;
  token: string;
  serverUrl: string;
  mode: 'video' | 'audio';
  otherName: string;
  isGroup: boolean;
  conversationId: string;
}

export function useImCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const routeParams = useLocalSearchParams<{
    callId: string;
    roomName: string;
    token: string;
    serverUrl: string;
    mode: string;
    otherName?: string;
    isGroupCall?: string;
    conversationId?: string;
  }>();
  const params = override ? override.params : routeParams;

  const callId = params.callId ? Number(params.callId) : 0;
  const token = params.token ?? '';
  const serverUrl = toWsUrl(params.serverUrl ?? '');
  const mode = (params.mode === 'video' ? 'video' : 'audio') as 'video' | 'audio';
  const otherName = params.otherName ?? t('im.callee');
  const isGroup = params.isGroupCall === 'true';
  const conversationId = params.conversationId ?? '';

  const [callState, setCallState] = useState<CallState>('connecting');
  const [rejectReason, setRejectReason] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [roomReady, setRoomReady] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const roomRef = useRef<any>(null);
  const durRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef(false);
  const endingRef = useRef(false);
  const roomReadyRef = useRef(false);
  const setRoomRefRef = useRef(meetingCtx?.setRoomRef);
  setRoomRefRef.current = meetingCtx?.setRoomRef;
  /** 通话接通时刻（ms），与大窗小窗共用同一时间源，保证计时一致 */
  const connectedAtRef = useRef(0);
  const meetingStartTimeMsRef = useRef(0);
  meetingStartTimeMsRef.current = meetingCtx?.state?.meetingStartTimeMs ?? 0;
  /** 非主动挂断时延迟结束：若 N 秒内未重连成功则结束通话并关闭 overlay，避免卡在「重连中」、聊天里仍显示「点击加入」 */
  const disconnectEndTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const DISCONNECT_END_DELAY_MS = 5000;

  useScreenAwake('lk-call');

  if (!IS_HARMONY && !roomRef.current) {
    const m = getLk();
    if (m) {
      roomRef.current = createSafeRoom(m.Room, {
        adaptiveStream: { pixelDensity: 'screen' },
      });
    }
  }

  useEffect(() => {
    return () => {
      setRoomRefRef.current?.(null);
      const room = roomRef.current;
      if (room) {
        if (room.state === 'connected') {
          try {
            room.disconnect(true);
          } catch {
            /* */
          }
        }
        roomRef.current = null;
      }
    };
    // Empty deps: cleanup only on unmount. meetingCtx in deps caused infinite loop (context value recreated each render).
  }, []);

  // 与大窗小窗共用 meetingStartTimeMs 计算已用时长，避免最小化再展开后计时归零或与小窗不同步
  useEffect(() => {
    if (callState !== 'active') return;
    const startMs = () => meetingStartTimeMsRef.current || connectedAtRef.current;
    const tick = () => {
      const ms = startMs();
      if (ms <= 0) return;
      setDuration(Math.max(0, Math.floor((Date.now() - ms) / 1000)));
    };
    tick();
    durRef.current = setInterval(tick, 1000);
    return () => {
      if (durRef.current) clearInterval(durRef.current);
    };
  }, [callState]);

  useEffect(() => {
    if (IS_HARMONY || isGroup || !conversationId || callId <= 0) return;
    const client = getRcRealtimeClient();
    const unsub = client.subscribeRoom(conversationId, (msg) => {
      const msgType = msg.t as string | undefined;
      const extra = msg.extra as Record<string, unknown> | undefined;
      const msgCallId = extra ? Number(extra.callId ?? 0) : 0;
      if (msgCallId !== callId) return;
      if (msgType === 'call_rejected') {
        const reason = (extra?.reason as string) ?? 'declined';
        setCallState('ended');
        setRejectReason(
          reason === 'busy' ? 'busy' : reason === 'timeout' ? 'timeout' : 'declined'
        );
        const room = roomRef.current;
        if (room && room.state === 'connected') {
          try {
            room.disconnect(true);
          } catch {
            /* */
          }
        }
      } else if (msgType === 'call_cancelled') {
        setCallState('ended');
        setRejectReason('cancelled');
        const room = roomRef.current;
        if (room && room.state === 'connected') {
          try {
            room.disconnect(true);
          } catch {
            /* */
          }
        }
      }
    });
    return unsub;
  }, [conversationId, callId, isGroup]);

  const meetingMinimized = meetingCtx?.state?.minimized ?? false;
  useEffect(() => {
    if (callState !== 'ended' || !rejectReason) return;
    const delay = meetingMinimized ? 0 : 2000;
    const timer = setTimeout(() => {
      if (override) override.onEnd();
      else router.back();
    }, delay);
    return () => clearTimeout(timer);
  }, [callState, rejectReason, override, router, meetingMinimized]);

  const rejectReasonText =
    rejectReason === 'busy'
      ? t('im.callerBusy')
      : rejectReason === 'timeout'
        ? t('im.callTimeout')
        : rejectReason === 'cancelled'
          ? t('im.callCancelled')
          : rejectReason === 'declined'
            ? t('im.callerDeclined')
            : null;

  useEffect(() => {
    if (IS_HARMONY) return;
    let dead = false;
    const m = getLk();
    if (!m) {
      setErr(t('im.callSdkNotAvailable'));
      return;
    }
    (async () => {
      try {
        await m.AudioSession.startAudioSession();
        if (!dead) {
          audioRef.current = true;
          setAudioReady(true);
        }
      } catch {
        if (!dead) setErr(t('im.callSdkNotAvailable'));
      }
    })();
    return () => {
      dead = true;
      if (!audioRef.current) return;
      try {
        m.AudioSession.stopAudioSession?.()?.catch?.(() => {});
      } catch {
        /* */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Audio init runs once on mount; t in deps causes infinite loop
  }, []);

  const handleEndCall = useCallback(async (userInitiated?: boolean) => {
    if (endingRef.current) return;
    endingRef.current = true;
    setCallState('ended');
    if (durRef.current) clearInterval(durRef.current);

    const room = roomRef.current;
    if (room) {
      try {
        const lp = room.localParticipant;
        if (lp) {
          const pubs = lp.trackPublications;
          if (pubs && typeof pubs.forEach === 'function') {
            pubs.forEach((pub: any) => {
              try {
                pub.track?.stop?.();
              } catch {
                /* */
              }
            });
          }
          try {
            await lp.setMicrophoneEnabled(false);
          } catch {
            /* */
          }
          try {
            await lp.setCameraEnabled(false);
          } catch {
            /* */
          }
        }
      } catch {
        /* */
      }
      // 仅在已连接时调用 disconnect，否则会触发 "cannot send signal request before connected"
      if (room.state === 'connected') {
        try {
          await room.disconnect(true);
        } catch {
          /* */
        }
      }
    }

    // 小窗模式下由 overlay 的 handleEnd 统一负责；仅用户主动点击挂断时发送 call_ended，避免对方挂断/断线时误发新记录
    if (!override) {
      endAllCallKitCalls();
      try {
        if (callId > 0) {
          isGroup ? await leaveGroupCall(callId) : await endCall(callId);
        }
      } catch {
        /* */
      }
      if (userInitiated === true && conversationId) {
        const msgType = isGroup ? 'group_call_ended' : 'call_ended';
        // 主叫端挂断时发送通话结束信令，并立即将会话标记为已读，避免自己产生一条「未读通话」角标
        sendCustomMessage(conversationId, msgType, '', {
          callId,
          mode,
          duration,
        }).catch(() => {});
        markRoomRead(conversationId).catch(() => {});
      }
      router.back();
    } else {
      override.onEnd(userInitiated);
    }
  }, [callId, isGroup, override, router, conversationId, mode, duration]);

  const onLkConnected = useCallback(() => {
    if (roomReadyRef.current) return;
    roomReadyRef.current = true;
    const now = Date.now();
    connectedAtRef.current = now;
    setErr(null);
    setIsReconnecting(false);
    setRoomReady(true);
    setCallState('active');
    meetingCtx?.setRoomRef(roomRef.current);
    meetingCtx?.setMeetingStartTimeMs?.(now);
  }, [meetingCtx]);

  const onLkDisconnected = useCallback(() => {
    roomReadyRef.current = false;
    setRoomReady(false);
  }, []);

  const onLkError = useCallback((e: Error) => {
    roomReadyRef.current = false;
    setRoomReady(false);
    setIsReconnecting(false);
    const msg = e?.message ?? '';
    const isLeaveRequest = /leave request|LeaveRequest/i.test(msg);
    setErr(isLeaveRequest ? null : (msg || 'Call failed'));
    if (isLeaveRequest) handleEndCall();
  }, [handleEndCall]);

  useEffect(() => {
    const room = roomRef.current;
    const m = getLk();
    if (!room || !m?.RoomEvent) return;
    const { RoomEvent, DisconnectReason } = m;
    const clientInitiated =
      DisconnectReason?.CLIENT_INITIATED ?? LK_DISCONNECT_CLIENT_INITIATED;
    const onDisconnected = (arg?: number | { reason?: number }) => {
      const reason =
        typeof arg === 'object' && arg?.reason !== undefined ? arg.reason : arg;
      const isClientInitiated = reason === clientInitiated;
      const isLeaveRequest = reason === LK_DISCONNECT_LEAVE_REQUEST;
      if (isClientInitiated || isLeaveRequest) {
        if (disconnectEndTimeoutRef.current) {
          clearTimeout(disconnectEndTimeoutRef.current);
          disconnectEndTimeoutRef.current = null;
        }
        handleEndCall();
      } else {
        setIsReconnecting(true);
        setRoomReady(false);
        if (disconnectEndTimeoutRef.current) {
          clearTimeout(disconnectEndTimeoutRef.current);
          disconnectEndTimeoutRef.current = null;
        }
        disconnectEndTimeoutRef.current = setTimeout(() => {
          disconnectEndTimeoutRef.current = null;
          handleEndCall();
        }, DISCONNECT_END_DELAY_MS);
      }
    };
    const onReconnecting = () => {
      setIsReconnecting(true);
      setErr(null);
    };
    const onReconnected = () => {
      if (disconnectEndTimeoutRef.current) {
        clearTimeout(disconnectEndTimeoutRef.current);
        disconnectEndTimeoutRef.current = null;
      }
      setIsReconnecting(false);
      setRoomReady(true);
      roomReadyRef.current = true;
      setErr(null);
    };
    room.on(RoomEvent.Disconnected, onDisconnected);
    room.on(RoomEvent.Reconnecting, onReconnecting);
    room.on(RoomEvent.Reconnected, onReconnected);
    return () => {
      if (disconnectEndTimeoutRef.current) {
        clearTimeout(disconnectEndTimeoutRef.current);
        disconnectEndTimeoutRef.current = null;
      }
      room.off(RoomEvent.Disconnected, onDisconnected);
      room.off(RoomEvent.Reconnecting, onReconnecting);
      room.off(RoomEvent.Reconnected, onReconnected);
    };
  }, [handleEndCall]);

  // 连接超时：若 SDK 内部抛错导致 onError 未触发，25 秒后强制显示错误，避免一直卡在「连接中」
  useEffect(() => {
    if (IS_HARMONY || !roomRef.current || !token || !serverUrl || roomReady || err) return;
    const id = setTimeout(() => {
      setErr((prev) => (roomReadyRef.current ? prev : prev ?? t('im.connectTimeout')));
    }, 25000);
    return () => clearTimeout(id);
  }, [roomReady, err, token, serverUrl, t]);

  // App 从后台回到前台时，若处于重连中则主动触发 room.reconnect（后台时定时器暂停，SDK 自动重连可能失败）
  const isReconnectingRef = useRef(isReconnecting);
  isReconnectingRef.current = isReconnecting;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next !== 'active') return;
      const room = roomRef.current;
      if (!room || !isReconnectingRef.current) return;
      const state = room.state as string;
      if (state !== 'disconnected' && state !== 'reconnecting') return;
      const t = token;
      if (!t) return;
      room.reconnect(t).catch(() => {});
    });
    return () => sub.remove();
  }, [token]);

  const lk = getLk();
  const ini = otherName.charAt(0).toUpperCase();
  const bg = hashColor(otherName);

  return {
    callId,
    token,
    serverUrl,
    mode,
    otherName,
    isGroup,
    conversationId,
    callState,
    setCallState,
    rejectReason,
    rejectReasonText,
    duration,
    err,
    setErr,
    audioReady,
    roomReady,
    roomRef,
    isReconnecting,
    handleEndCall,
    onLkConnected,
    onLkDisconnected,
    onLkError,
    onMinimize: override?.onMinimize,
    lk,
    ini,
    bg,
  };
}
