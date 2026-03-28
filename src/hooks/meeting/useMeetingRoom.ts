/**
 * Meeting room connection state, duration, end meeting, LiveKit event handlers
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { getMeeting, getMeetingToken, refreshMeetingToken, leaveMeeting } from '@/src/services/meeting/online';
import { getUserId } from '@/src/store/auth';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { getLk, isHarmony, createSafeRoom } from '@/src/features/meeting/roomUtils';
import {
  LK_DISCONNECT_CLIENT_INITIATED,
  LK_DISCONNECT_LEAVE_REQUEST,
} from '@/src/features/meeting/roomConstants';

export function useMeetingRoom(params: {
  meetingId: number;
  token: string;
  serverUrl: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const { meetingId, token, serverUrl } = params;

  const [roomReady, setRoomReady] = useState(false);
  const [duration, setDuration] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [hostIdentity, setHostIdentity] = useState<string | null>(null);

  const roomRef = useRef<any>(null);
  const durRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef(false);
  const endingRef = useRef(false);
  const roomReadyRef = useRef(false);

  const lk = getLk();

  if (!isHarmony && lk && !roomRef.current) {
    roomRef.current = createSafeRoom(lk.Room, { adaptiveStream: { pixelDensity: 'screen' } });
  }

  useEffect(() => {
    if (meetingId <= 0) return;
    getMeeting(meetingId)
      .then((m) => {
        setIsHost(m.organizerId === getUserId());
        setHostIdentity(m.organizerId ? `admin:${m.organizerId}` : null);
      })
      .catch(() => {
        setIsHost(false);
        setHostIdentity(null);
      });
  }, [meetingId]);

  useEffect(() => {
    if (roomReady) {
      durRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => {
      if (durRef.current) clearInterval(durRef.current);
    };
  }, [roomReady]);

  const handleEndMeeting = useCallback(async () => {
    if (endingRef.current) return;
    endingRef.current = true;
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
              } catch { /* */ }
            });
          }
          try { await lp.setMicrophoneEnabled(false); } catch { /* */ }
          try { await lp.setCameraEnabled(false); } catch { /* */ }
        }
      } catch { /* */ }
      // 仅在已连接时调用 disconnect，否则会触发 "cannot send signal request before connected"
      if (room.state === 'connected') {
        try { await room.disconnect(true); } catch { /* */ }
      }
    }

    if (meetingId > 0) {
      try { await leaveMeeting(meetingId); } catch { /* */ }
    }
    if (override) {
      override.onEnd();
    } else {
      router.back();
    }
  }, [meetingId, override, router]);

  const onLkConnected = useCallback(() => {
    if (roomReadyRef.current) return;
    roomReadyRef.current = true;
    setErr(null);
    setIsReconnecting(false);
    setRoomReady(true);
    meetingCtx?.setRoomRef(roomRef.current);
    meetingCtx?.setMeetingStartTimeMs?.(Date.now());
  }, [meetingCtx]);

  const onLkDisconnected = useCallback(() => {
    roomReadyRef.current = false;
    setRoomReady(false);
  }, []);

  const onLkError = useCallback((e: Error) => {
    roomReadyRef.current = false;
    setRoomReady(false);
    setIsReconnecting(false);
    setErr(e?.message ?? t('im.callFailed'));
  }, [t]);

  const meetingCtxRef = useRef(meetingCtx);
  meetingCtxRef.current = meetingCtx;
  useEffect(() => {
    return () => {
      meetingCtxRef.current?.setRoomRef(null);
      const room = roomRef.current;
      if (room) {
        if (room.state === 'connected') {
          try { room.disconnect(true); } catch { /* */ }
        }
        roomRef.current = null;
      }
    };
    // 空 deps：仅在组件卸载时 cleanup。meetingCtx 在 deps 中会导致 minimize 时 context 变化触发 cleanup 从而断开连接
  }, []);

  useEffect(() => {
    if (isHarmony) return;
    const m = getLk();
    if (!m) {
      setErr(t('im.callSdkNotAvailable'));
      return;
    }
    let dead = false;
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
      } catch { /* */ }
    };
  }, [t]);

  useEffect(() => {
    const room = roomRef.current;
    const m = getLk();
    if (!room || !m?.RoomEvent) return;
    const { RoomEvent, DisconnectReason } = m;
    const clientInitiated = DisconnectReason?.CLIENT_INITIATED ?? LK_DISCONNECT_CLIENT_INITIATED;

    const onDisconnected = (arg?: number | { reason?: number }) => {
      const reason = typeof arg === 'object' && arg?.reason !== undefined ? arg.reason : arg;
      const isClientInitiated = reason === clientInitiated;
      const isLeaveRequest = reason === LK_DISCONNECT_LEAVE_REQUEST;
      if (isClientInitiated || isLeaveRequest) {
        handleEndMeeting();
      } else {
        setIsReconnecting(true);
        setRoomReady(false);
        // 非主动断开：3 秒后自动尝试用新 token 重连
        if (meetingId > 0 && !endingRef.current) {
          setTimeout(async () => {
            if (endingRef.current) return;
            try {
              const resp = await refreshMeetingToken(meetingId);
              const r = roomRef.current;
              if (r && !endingRef.current) {
                await r.connect(serverUrl, resp.token);
              }
            } catch {
              // 自动重连失败，保持 isReconnecting 状态，用户可手动重试
            }
          }, 3000);
        }
      }
    };
    const onReconnecting = () => {
      setIsReconnecting(true);
      setErr(null);
    };
    const onReconnected = () => {
      setIsReconnecting(false);
      setRoomReady(true);
      roomReadyRef.current = true;
      setErr(null);
    };

    room.on(RoomEvent.Disconnected, onDisconnected);
    room.on(RoomEvent.Reconnecting, onReconnecting);
    room.on(RoomEvent.Reconnected, onReconnected);
    return () => {
      room.off(RoomEvent.Disconnected, onDisconnected);
      room.off(RoomEvent.Reconnecting, onReconnecting);
      room.off(RoomEvent.Reconnected, onReconnected);
    };
  }, [handleEndMeeting]);

  // 连接超时：若 SDK 内部抛错导致 onError 未触发，25 秒后强制显示错误，避免一直卡在「连接中」
  const CONNECT_TIMEOUT_MS = 25000;
  useEffect(() => {
    if (!roomRef.current || !token || !serverUrl || roomReady || err || isHarmony) return;
    const id = setTimeout(() => {
      setErr((prev) => (roomReadyRef.current ? prev : prev ?? t('im.connectTimeout')));
    }, CONNECT_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [roomReady, err, token, serverUrl, t]);

  useEffect(() => {
    if (meetingId <= 0 || !roomRef.current) return;
    const interval = setInterval(async () => {
      try {
        const room = roomRef.current;
        if (!room || room.state !== 'connected') return;
        const resp = await refreshMeetingToken(meetingId);
        // 使用 engine.client.sendUpdateToken 更新 token，避免断开重连
        if (room.engine?.client?.sendUpdateToken) {
          await room.engine.client.sendUpdateToken(resp.token);
        }
      } catch { /* */ }
    }, 45 * 60 * 1000);
    return () => clearInterval(interval);
  }, [meetingId]);

  // App 从后台回到前台时，若处于重连中则主动拉新 token 并 reconnect
  const isReconnectingRef = useRef(isReconnecting);
  isReconnectingRef.current = isReconnecting;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next !== 'active') return;
      const room = roomRef.current;
      if (!room || !isReconnectingRef.current || meetingId <= 0) return;
      const state = room.state as string;
      if (state !== 'disconnected' && state !== 'reconnecting') return;
      refreshMeetingToken(meetingId)
        .then((resp) => room.connect(serverUrl, resp.token))
        .catch(() => {});
    });
    return () => sub.remove();
  }, [meetingId, serverUrl]);

  return {
    roomRef,
    roomReady,
    duration,
    err,
    setErr,
    audioReady,
    isReconnecting,
    isHost,
    hostIdentity,
    lk,
    handleEndMeeting,
    onLkConnected,
    onLkDisconnected,
    onLkError,
  };
}
