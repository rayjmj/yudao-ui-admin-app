/**
 * 音视频通话页 — 1v1 & 群通话 · 商业级全功能
 * LiveKit React Native 2.9+ · 全部按钮逻辑已实装
 *
 * 功能:
 *  ✓ 静音：setMicrophoneEnabled
 *  ✓ 扬声器：AudioSession.configureAudio + selectAudioOutput
 *  ✓ 摄像头开/关：setCameraEnabled
 *  ✓ 翻转摄像头：switchCamera / restartTrack
 *  ✓ 挂断：API + room.disconnect（防重入）
 *  ✓ 通话计时（mm:ss / hh:mm:ss）
 *  ✓ 屏幕常亮 useKeepAwake
 *  ✓ 1v1 对方挂断自动结束
 *  ✓ 群通话参与者计数
 *  ✓ 连接中脉冲动画 + overlay
 *  ✓ 连接品质指示器
 *  ✓ HarmonyOS 降级
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform,
  Animated,
  StatusBar,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { endCall } from '@/src/services/im/imCall';
import { leaveGroupCall } from '@/src/services/meeting/online';
import { sendCustomMessage } from '@/src/services/im/rocketChat';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

const isHarmony = (Platform.OS as string) === 'harmony';

// ── Helpers ──

function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  if (Platform.OS === 'android') {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1');
  }
  if (/^wss?:\/\//.test(s)) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

function fmtDur(sec: number): string {
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function hashColor(name: string): string {
  const palette = ['#4A90D9', '#50C878', '#E67E22', '#9B59B6', '#E74C3C', '#1ABC9C', '#F39C12', '#3498DB'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return palette[Math.abs(h) % palette.length];
}

// ── LiveKit lazy loader ──

const LK_DISCONNECT_CLIENT_INITIATED = 1;

let _lk: {
  LiveKitRoom: any; useTracks: any; VideoTrack: any; isTrackReference: any;
  AudioSession: any; Room: any; Track: any; RoomEvent: any;
  ConnectionQuality: any; DisconnectReason: any;
} | null = null;
let _lkErr = false;

function getLk() {
  if (_lk) return _lk;
  if (_lkErr) return null;
  try {
    const rn = require('@livekit/react-native');
    const lk = require('livekit-client');
    _lk = {
      LiveKitRoom: rn.LiveKitRoom, useTracks: rn.useTracks,
      VideoTrack: rn.VideoTrack, isTrackReference: rn.isTrackReference,
      AudioSession: rn.AudioSession, Room: lk.Room,
      Track: lk.Track, RoomEvent: lk.RoomEvent,
      ConnectionQuality: lk.ConnectionQuality,
      DisconnectReason: lk.DisconnectReason,
    };
    return _lk;
  } catch { _lkErr = true; return null; }
}

// ── Keep-awake ──

function useScreenAwake() {
  useEffect(() => {
    try {
      const ka = require('expo-keep-awake');
      ka.activateKeepAwakeAsync('lk-call').catch(() => {});
      return () => { try { ka.deactivateKeepAwake('lk-call'); } catch { /* */ } };
    } catch { return undefined; }
  }, []);
}

// ── Pulse rings ──

function PulseRings() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const mk = (v: Animated.Value, d: number) =>
      Animated.loop(Animated.sequence([
        Animated.delay(d),
        Animated.timing(v, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]));
    const x = mk(a1, 0); const y = mk(a2, 600);
    x.start(); y.start();
    return () => { x.stop(); y.stop(); };
  }, [a1, a2]);
  const ring = (v: Animated.Value) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }) }],
  });
  return (<><Animated.View style={ring(a1)} pointerEvents="none" /><Animated.View style={ring(a2)} pointerEvents="none" /></>);
}

// ── Control button ──

function Ctrl({ icon, label, active, danger, onPress, disabled }: {
  icon: string; label: string; active?: boolean; danger?: boolean;
  onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable style={[S.ctrlBtn, disabled && { opacity: 0.4 }]} onPress={onPress} disabled={disabled}>
      <View style={[S.ctrlCircle, active && S.ctrlCircleActive, danger && S.ctrlCircleDanger]}>
        <IconIon name={icon as any} size={24} color={active ? '#333' : '#fff'} />
      </View>
      <Text style={[S.ctrlLabel, active && S.ctrlLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function HangUp({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <View style={S.hangUpRow}>
      <Pressable style={S.hangUpBtn} onPress={onPress}>
        <IconIon name="call" size={30} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
      </Pressable>
      <Text style={S.hangUpLabel}>{label}</Text>
    </View>
  );
}

// ── Connection quality dot ──

function QualityDot({ room }: { room: any }) {
  const [q, setQ] = useState<number>(3);
  const lk = getLk();
  useEffect(() => {
    if (!room || !lk) return;
    const handler = (_: unknown, quality: number) => setQ(quality);
    room.on(lk.RoomEvent.ConnectionQualityChanged, handler);
    return () => { room.off(lk.RoomEvent.ConnectionQualityChanged, handler); };
  }, [room, lk]);
  const color = q >= 3 ? '#4ade80' : q === 2 ? '#facc15' : '#ef4444';
  return <View style={[S.qualityDot, { backgroundColor: color }]} />;
}

// ═══════════════════════════════════════
// RoomContent — rendered inside LiveKitRoom once connected
// ═══════════════════════════════════════
function RoomContent({ room, mode, otherName, isGroup, callState, setCallState, duration, onEndCall, onMinimize, insets }: {
  room: any; mode: 'video' | 'audio'; otherName: string; isGroup: boolean;
  callState: string; setCallState: (s: any) => void;
  duration: number; onEndCall: () => void; onMinimize?: () => void; insets: { top: number; bottom: number };
}) {
  const { t } = useTranslation();
  const lk = getLk()!;
  const { useTracks, VideoTrack, isTrackReference, Track, RoomEvent, AudioSession } = lk;

  const cameraTracks = useTracks([Track.Source.Camera]);
  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState(mode === 'video');
  const [speaker, setSpeaker] = useState(mode === 'video' || isGroup);
  const [pCount, setPCount] = useState(1);
  const facingRef = useRef<'user' | 'environment'>('user');

  // ── Initial audio output ──
  useEffect(() => {
    (async () => {
      try {
        const output = (mode === 'video' || isGroup) ? 'speaker' : 'earpiece';
        await AudioSession.configureAudio({
          android: { preferredOutputList: [output] },
          ios: { defaultOutput: output },
        });
      } catch { /* */ }
    })();
  }, [mode, isGroup, AudioSession]);

  // ── Participant tracking ──
  useEffect(() => {
    if (!room) return;
    const upd = () => setPCount(room.numParticipants + 1);
    upd();
    room.on(RoomEvent.ParticipantConnected, upd);
    room.on(RoomEvent.ParticipantDisconnected, upd);
    return () => { room.off(RoomEvent.ParticipantConnected, upd); room.off(RoomEvent.ParticipantDisconnected, upd); };
  }, [room, RoomEvent]);

  // ── 1v1: auto-end when remote leaves ──
  useEffect(() => {
    if (!room || isGroup) return;
    const onLeft = () => {
      if (room.remoteParticipants.size === 0 && callState === 'active') {
        onEndCall();
      }
    };
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    return () => { room.off(RoomEvent.ParticipantDisconnected, onLeft); };
  }, [room, isGroup, callState, onEndCall, RoomEvent]);

  // ── Promote to active when remote joins ──
  useEffect(() => {
    if (room && pCount > 1 && callState === 'connecting') setCallState('active');
  }, [pCount, room, callState, setCallState]);

  // ═══════════ Button handlers — ALL fully implemented ═══════════

  const toggleMic = useCallback(async () => {
    if (!room?.localParticipant) return;
    const next = !muted;
    try { await room.localParticipant.setMicrophoneEnabled(!next); } catch { /* */ }
    setMuted(next);
  }, [room, muted]);

  const toggleCam = useCallback(async () => {
    if (mode !== 'video' || !room?.localParticipant) return;
    const next = !camOn;
    try { await room.localParticipant.setCameraEnabled(next); } catch { /* */ }
    setCamOn(next);
  }, [room, mode, camOn]);

  const toggleSpeaker = useCallback(async () => {
    const next = !speaker;
    setSpeaker(next);
    try {
      const target = next ? 'speaker' : 'earpiece';
      await AudioSession.configureAudio({
        android: { preferredOutputList: [target] },
        ios: { defaultOutput: target },
      });
      if (typeof AudioSession.selectAudioOutput === 'function') {
        const outputs: any[] = typeof AudioSession.getAudioOutputs === 'function'
          ? await AudioSession.getAudioOutputs() : [];
        const match = outputs.find((o: any) => {
          const name = (o.name || o.type || '').toLowerCase();
          return next
            ? name.includes('speaker') || o.type === 'speaker'
            : name.includes('earpiece') || name.includes('phone') || o.type === 'earpiece';
        });
        if (match) {
          await AudioSession.selectAudioOutput(match.deviceId ?? match.portName ?? match);
        }
      }
    } catch { /* */ }
  }, [speaker, AudioSession]);

  const flipCam = useCallback(async () => {
    if (mode !== 'video' || !room?.localParticipant) return;
    try {
      const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      const track = pub?.track;
      if (!track) return;
      if (typeof track.switchCamera === 'function') {
        await track.switchCamera();
        facingRef.current = facingRef.current === 'user' ? 'environment' : 'user';
      } else if (typeof track.restartTrack === 'function') {
        const next = facingRef.current === 'user' ? 'environment' : 'user';
        facingRef.current = next;
        await track.restartTrack({ facingMode: next });
      }
    } catch { /* */ }
  }, [room, mode, Track]);

  // ═══════════ Render ═══════════

  const localId = room?.localParticipant?.identity;
  const remoteCams = cameraTracks.filter(
    (tr: unknown) => isTrackReference(tr) && localId && (tr as any).participant.identity !== localId
  );
  const localCam = cameraTracks.find(
    (tr: unknown) => isTrackReference(tr) && localId && (tr as any).participant.identity === localId
  );
  const ini = otherName.charAt(0).toUpperCase();
  const bg = hashColor(otherName);

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Top bar */}
      <View style={[S.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={S.topBarRow}>
          {onMinimize && (
            <Pressable onPress={onMinimize} hitSlop={8}>
              <IconIon name="chevron-down" size={22} color="#fff" />
            </Pressable>
          )}
          <QualityDot room={room} />
          <Text style={S.topBarTime}>
            {callState === 'active' ? fmtDur(duration) : t('im.connecting')}
          </Text>
        </View>
        {isGroup && callState === 'active' && (
          <Text style={S.topBarSub}>{t('im.participantCount', { n: pCount })}</Text>
        )}
      </View>

      {/* Main area */}
      {mode === 'video' ? (
        <>
          <View style={S.remoteArea}>
            {remoteCams.length > 0 && isTrackReference(remoteCams[0]) ? (
              <VideoTrack trackRef={remoteCams[0]} style={S.remoteVideo} objectFit="cover" iosPIP={{ enabled: true }} />
            ) : (
              <View style={S.audioCenter}>
                <View style={[S.avatarLg, { backgroundColor: bg }]}>
                  <Text style={S.avatarLgText}>{ini}</Text>
                </View>
                <Text style={S.calleeName}>{otherName}</Text>
              </View>
            )}
          </View>
          {localCam && isTrackReference(localCam) && (
            <View style={[S.pip, { top: insets.top + 60 }]}>
              <VideoTrack trackRef={localCam} style={S.pipVideo} objectFit="cover" />
            </View>
          )}
        </>
      ) : (
        <View style={S.audioCenter}>
          <View style={S.ringWrap}>
            {callState !== 'active' && <PulseRings />}
            <View style={[S.avatarLg, { backgroundColor: bg }]}>
              <Text style={S.avatarLgText}>{ini}</Text>
            </View>
          </View>
          <Text style={S.calleeName}>{otherName}</Text>
          {callState === 'active' && <Text style={S.duration}>{fmtDur(duration)}</Text>}
          {callState === 'connecting' && <Text style={S.subStatus}>{t('im.connecting')}</Text>}
        </View>
      )}

      {/* Controls */}
      <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <View style={S.controlRow}>
          <Ctrl icon={muted ? 'mic-off' : 'mic'} label={muted ? t('im.unmute') : t('im.mute')} active={muted} onPress={toggleMic} />
          <Ctrl icon={speaker ? 'volume-high' : 'volume-low'} label={speaker ? t('im.speakerOn') : t('im.speakerOff')} active={speaker} onPress={toggleSpeaker} />
          {mode === 'video' && (
            <Ctrl icon={camOn ? 'videocam' : 'videocam-off'} label={camOn ? t('im.cameraOff') : t('im.cameraOn')} active={!camOn} onPress={toggleCam} />
          )}
          {mode === 'video' && (
            <Ctrl icon="camera-reverse" label={t('im.flipCamera')} onPress={flipCam} />
          )}
        </View>
        <HangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}

// ═══════════════════════════════════════
// Main screen
// ═══════════════════════════════════════
export default function ImCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const routeParams = useLocalSearchParams<{
    callId: string; roomName: string; token: string; serverUrl: string;
    mode: string; otherName?: string; isGroupCall?: string; conversationId?: string;
  }>();
  const params = override ? override.params : routeParams;

  const callId = params.callId ? Number(params.callId) : 0;
  const token = params.token ?? '';
  const serverUrl = toWsUrl(params.serverUrl ?? '');
  const mode = (params.mode === 'video' ? 'video' : 'audio') as 'video' | 'audio';
  const otherName = params.otherName ?? t('im.callee');
  const isGroup = params.isGroupCall === 'true';
  const conversationId = params.conversationId ?? '';

  const [callState, setCallState] = useState<'connecting' | 'ringing' | 'active' | 'ended'>('connecting');
  const [rejectReason, setRejectReason] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [roomReady, setRoomReady] = useState(false);
  const roomRef = useRef<any>(null);
  const durRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef(false);
  const endingRef = useRef(false);

  useScreenAwake();

  if (!isHarmony && !roomRef.current) {
    const m = getLk();
    if (m) {
      roomRef.current = new m.Room({
        adaptiveStream: { pixelDensity: 'screen' },
      });
    }
  }

  // Cleanup room on unmount
  useEffect(() => {
    return () => {
      meetingCtx?.setRoomRef(null);
      const room = roomRef.current;
      if (room) {
        try { room.disconnect(true); } catch { /* */ }
        roomRef.current = null;
      }
    };
  }, [meetingCtx]);

  useEffect(() => {
    if (callState === 'active') {
      durRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => { if (durRef.current) clearInterval(durRef.current); };
  }, [callState]);

  // 1v1 主叫：订阅 call_rejected / call_cancelled，收到后停止响铃并展示原因
  useEffect(() => {
    if (isHarmony || isGroup || !conversationId || callId <= 0) return;
    const client = getRcRealtimeClient();
    const unsub = client.subscribeRoom(conversationId, (msg) => {
      const t = msg.t as string | undefined;
      const extra = msg.extra as Record<string, unknown> | undefined;
      const msgCallId = extra ? Number(extra.callId ?? 0) : 0;
      if (msgCallId !== callId) return;
      if (t === 'call_rejected') {
        const reason = (extra?.reason as string) ?? 'declined';
        setCallState('ended');
        setRejectReason(reason === 'busy' ? 'busy' : reason === 'timeout' ? 'timeout' : 'declined');
        const room = roomRef.current;
        if (room) {
          try { room.disconnect(true); } catch { /* */ }
        }
      } else if (t === 'call_cancelled') {
        setCallState('ended');
        setRejectReason('cancelled');
        const room = roomRef.current;
        if (room) {
          try { room.disconnect(true); } catch { /* */ }
        }
      }
    });
    return unsub;
  }, [conversationId, callId, isGroup]);

  // call_rejected/call_cancelled 收到后自动返回（小窗时立即返回，全屏时展示原因 2 秒后返回）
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

  const rejectReasonText = rejectReason === 'busy' ? t('im.callerBusy')
    : rejectReason === 'timeout' ? t('im.callTimeout')
    : rejectReason === 'cancelled' ? t('im.callCancelled')
    : rejectReason === 'declined' ? t('im.callerDeclined')
    : null;

  useEffect(() => {
    if (isHarmony) return;
    let dead = false;
    const m = getLk();
    if (!m) { setErr(t('im.callSdkNotAvailable')); return; }
    (async () => {
      try {
        await m.AudioSession.startAudioSession();
        if (!dead) { audioRef.current = true; setAudioReady(true); }
      } catch {
        if (!dead) setErr(t('im.callSdkNotAvailable'));
      }
    })();
    return () => {
      dead = true;
      if (!audioRef.current) return;
      try { m.AudioSession.stopAudioSession?.()?.catch?.(() => {}); } catch { /* */ }
    };
  }, [t]);

  const handleEndCall = useCallback(async () => {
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
              try { pub.track?.stop?.(); } catch { /* */ }
            });
          }
          try { await lp.setMicrophoneEnabled(false); } catch { /* */ }
          try { await lp.setCameraEnabled(false); } catch { /* */ }
        }
      } catch { /* */ }
      try {
        await room.disconnect(true);
      } catch { /* */ }
    }

    try {
      if (callId > 0) { isGroup ? await leaveGroupCall(callId) : await endCall(callId); }
    } catch { /* */ }
    if (conversationId) {
      const msgType = isGroup
        ? 'group_call_ended'
        : duration > 0
          ? 'call_ended'
          : null;
      if (msgType) {
        sendCustomMessage(conversationId, msgType, '', {
          callId, mode, duration,
        }).catch(() => {});
      }
    }
    if (override) {
      override.onEnd();
    } else {
      router.back();
    }
  }, [callId, isGroup, override, router, conversationId, mode, duration]);

  const ini = otherName.charAt(0).toUpperCase();
  const bg = hashColor(otherName);
  const lk = getLk();

  const roomReadyRef = useRef(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const onLkConnected = useCallback(() => {
    if (roomReadyRef.current) return;
    roomReadyRef.current = true;
    setErr(null);
    setIsReconnecting(false);
    setRoomReady(true);
    setCallState('active');
    meetingCtx?.setRoomRef(roomRef.current);
  }, [meetingCtx]);
  const onLkDisconnected = useCallback(() => {
    roomReadyRef.current = false;
    setRoomReady(false);
  }, []);
  const onLkError = useCallback((e: Error) => {
    roomReadyRef.current = false;
    setRoomReady(false);
    setIsReconnecting(false);
    setErr(e?.message ?? 'Call failed');
  }, []);

  useEffect(() => {
    const room = roomRef.current;
    const m = getLk();
    if (!room || !m?.RoomEvent) return;
    const { RoomEvent, DisconnectReason } = m;
    const clientInitiated = DisconnectReason?.CLIENT_INITIATED ?? LK_DISCONNECT_CLIENT_INITIATED;
    const onDisconnected = (arg?: number | { reason?: number }) => {
      const reason = typeof arg === 'object' && arg?.reason !== undefined ? arg.reason : arg;
      if (reason === clientInitiated) {
        handleEndCall();
      } else {
        setIsReconnecting(true);
        setRoomReady(false);
      }
    };
    const onReconnecting = () => { setIsReconnecting(true); setErr(null); };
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
  }, [handleEndCall]);

  if (isHarmony) {
    return (
      <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" />
        <View style={S.centerArea}>
          <IconIon name="videocam-outline" size={64} color="#555" />
          <Text style={S.statusText}>{t('im.callHarmonyPlaceholder')}</Text>
        </View>
        <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
          <HangUp onPress={handleEndCall} label={t('im.endCall')} />
        </View>
      </View>
    );
  }

  if (err) {
    return (
      <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" />
        <View style={S.centerArea}>
          <IconIon name="alert-circle-outline" size={48} color="#e74c3c" />
          <Text style={[S.statusText, { marginTop: 16 }]}>{err}</Text>
          <Pressable
            style={({ pressed }) => [
              { marginTop: 24, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.2)' },
              pressed && { opacity: 0.8 },
            ]}
            onPress={() => setErr(null)}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>{t('im.retry')}</Text>
          </Pressable>
        </View>
        <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
          <HangUp onPress={handleEndCall} label={t('im.endCall')} />
        </View>
      </View>
    );
  }

  if (!audioReady || !lk) {
    return (
      <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" />
        <View style={S.centerArea}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={S.statusText}>{t('im.connecting')}</Text>
        </View>
      </View>
    );
  }

  const { LiveKitRoom } = lk;

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" />

      <LiveKitRoom
        room={roomRef.current}
        serverUrl={serverUrl}
        token={token}
        connect={true}
        audio={roomReady}
        video={roomReady && mode === 'video'}
        onConnected={onLkConnected}
        onDisconnected={onLkDisconnected}
        onError={onLkError}
      >
        {roomReady && roomRef.current ? (
          <RoomContent
            room={roomRef.current} mode={mode} otherName={otherName}
            isGroup={isGroup} callState={callState} setCallState={setCallState}
            duration={duration} onEndCall={handleEndCall} onMinimize={override?.onMinimize} insets={insets}
          />
        ) : null}
      </LiveKitRoom>

      {!roomReady && !err && !isReconnecting && (
        <View style={[StyleSheet.absoluteFill, S.overlay]}>
          <View style={S.overlayContent}>
            <View style={S.ringWrap}>
              {!rejectReason && <PulseRings />}
              <View style={[S.avatarLg, { backgroundColor: bg }]}>
                <Text style={S.avatarLgText}>{ini}</Text>
              </View>
            </View>
            <Text style={S.calleeName}>{otherName}</Text>
            <Text style={S.subStatus}>
              {rejectReasonText ?? t('im.connecting')}
            </Text>
          </View>
          <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
            <HangUp onPress={handleEndCall} label={t('im.endCall')} />
          </View>
        </View>
      )}
      {isReconnecting && (
        <View style={[StyleSheet.absoluteFill, S.overlay]}>
          <View style={S.overlayContent}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={[S.calleeName, { marginTop: 16 }]}>{otherName}</Text>
            <Text style={S.subStatus}>{t('im.reconnecting')}</Text>
          </View>
          <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
            <HangUp onPress={handleEndCall} label={t('im.endCall')} />
          </View>
        </View>
      )}
    </View>
  );
}

// ═══════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },

  topBar: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
    alignItems: 'center', paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.35)',
  },
  topBarRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topBarTime: { fontSize: 15, fontWeight: '600', color: '#fff' },
  topBarSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  qualityDot: { width: 8, height: 8, borderRadius: 4 },

  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusText: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', paddingHorizontal: 32, marginTop: 12 },

  audioCenter: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  ringWrap: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  avatarLg: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center' },
  avatarLgText: { fontSize: 44, fontWeight: '700', color: '#fff' },
  calleeName: { fontSize: 24, fontWeight: '600', color: '#fff', marginBottom: 6 },
  duration: { fontSize: 15, color: 'rgba(255,255,255,0.6)', fontVariant: ['tabular-nums'], marginTop: 4 },
  subStatus: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8 },

  remoteArea: { flex: 1 },
  remoteVideo: { width: '100%', height: '100%' },
  pip: {
    position: 'absolute', right: 16, width: 110, height: 155, borderRadius: 12,
    overflow: 'hidden', backgroundColor: '#222', borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)',
  },
  pipVideo: { width: '100%', height: '100%' },

  controlBar: { paddingTop: 16, alignItems: 'center' },
  controlRow: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginBottom: 28 },

  ctrlBtn: { alignItems: 'center', width: 64 },
  ctrlCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center',
  },
  ctrlCircleActive: { backgroundColor: '#fff' },
  ctrlCircleDanger: { backgroundColor: '#e74c3c' },
  ctrlLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6, textAlign: 'center' },
  ctrlLabelActive: { color: '#fff' },

  hangUpRow: { alignItems: 'center' },
  hangUpBtn: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: '#e74c3c',
    justifyContent: 'center', alignItems: 'center',
  },
  hangUpLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6 },

  overlay: { backgroundColor: '#111', justifyContent: 'space-between' },
  overlayContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
