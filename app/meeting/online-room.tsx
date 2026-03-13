/**
 * Online Meeting Room — 商业级 LiveKit 多人视频会议
 *
 * 功能:
 *  ✓ 静音：setMicrophoneEnabled (async)
 *  ✓ 扬声器切换：AudioSession.configureAudio + selectAudioOutput
 *  ✓ 摄像头开/关：setCameraEnabled (async)
 *  ✓ 翻转摄像头：switchCamera / restartTrack
 *  ✓ 屏幕共享：setScreenShareEnabled (iOS 需 Broadcast Extension)
 *  ✓ 离会：stop tracks → disconnect room → leaveMeeting API
 *  ✓ 会议计时（mm:ss / hh:mm:ss）
 *  ✓ 屏幕常亮 useKeepAwake
 *  ✓ 参与者计数 + 列表面板
 *  ✓ 连接品质指示器
 *  ✓ 连接中脉冲动画 + overlay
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
  FlatList,
  Dimensions,
  Animated,
  StatusBar,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Keyboard,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import SafeTextInput from '@/src/platform/SafeTextInput';
import {
  leaveMeeting,
  getMeeting,
  getMeetingToken,
  getTranscriptions,
  muteMeetingParticipant,
  removeMeetingParticipant,
  startRecording,
  stopRecording,
  getRecordingStatus,
  sendMeetingChatMessage,
  getMeetingChatMessages,
  uploadMeetingChatFile,
} from '@/src/services/meeting/online';
import type {
  MeetingTranscriptionResp,
  MeetingChatMessageResp,
} from '@/src/services/meeting/online';
import { getUserId } from '@/src/store/auth';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { saveToMyCloud } from '@/src/platform/meetingChatFile';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

const isHarmony = (Platform.OS as string) === 'harmony';
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/** LiveKit DisconnectReason.CLIENT_INITIATED = 1（用户主动挂断） */
const LK_DISCONNECT_CLIENT_INITIATED = 1;

/** 商业级：最大订阅/渲染视频数 */
const MAX_SUBSCRIBED_VIDEOS = 16;
const MAX_RENDERED_VIDEOS = 16;
const SPEAKER_THUMBNAIL_COUNT = 9;

function toWsUrl(serverUrl: string): string {
  let s = (serverUrl || '').trim();
  if (!s) s = 'http://localhost:7880';
  if (Platform.OS === 'android') {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1');
  }
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

/** 常用表情（Unicode emoji），点击插入到输入框 */
const EMOJI_LIST = [
  '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😗', '😋', '😛', '😜', '🤪', '😝',
  '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '🙄', '😏', '😣', '😥', '😮', '🤐', '😯', '😪', '😫', '😴',
  '👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '🙌', '👏', '🙏', '💪', '❤️', '🧡', '💛',
  '💚', '💙', '💜', '🖤', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️',
  '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '⚾', '🎾', '🎱', '🎳', '🎯', '🀄', '🎮', '👾', '🕹️',
  '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💽', '💾', '💿', '📀', '🎵', '🎶', '🎼', '🎤', '🎧', '📻', '🎷', '🎸', '🎹',
];

function fmtDur(sec: number): string {
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

// ── LiveKit lazy loader ──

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
      ka.activateKeepAwakeAsync('lk-meeting').catch(() => {});
      return () => { try { ka.deactivateKeepAwake('lk-meeting'); } catch { /* */ } };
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

function Ctrl({ icon, label, active, danger, onPress, disabled, badge }: {
  icon: string; label: string; active?: boolean; danger?: boolean;
  onPress: () => void; disabled?: boolean; badge?: number;
}) {
  return (
    <Pressable style={[S.ctrlBtn, disabled && { opacity: 0.4 }]} onPress={onPress} disabled={disabled}>
      <View style={[S.ctrlCircle, active && S.ctrlCircleActive, danger && S.ctrlCircleDanger]}>
        <IconIon name={icon as any} size={24} color={active ? '#333' : '#fff'} />
        {badge != null && badge > 0 && (
          <View style={S.ctrlBadge}>
            <Text style={S.ctrlBadgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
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
// ParticipantsPanel — with host mute/remove actions
// ═══════════════════════════════════════
function ParticipantsPanel({
  participants,
  localIdentity,
  pCount,
  insets,
  meetingId,
  isHost,
  raisedHandParticipants,
  t,
}: {
  participants: any[];
  localIdentity: string;
  pCount: number;
  insets: { top: number; bottom: number };
  meetingId: number;
  isHost: boolean;
  raisedHandParticipants: Set<string>;
  t: (key: string) => string;
}) {
  const [muting, setMuting] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const handleMute = useCallback(
    async (identity: string) => {
      if (meetingId <= 0 || muting) return;
      setMuting(identity);
      try {
        await muteMeetingParticipant(meetingId, identity);
      } catch {
        Alert.alert(t('common.tip'), t('common.failed'));
      } finally {
        setMuting(null);
      }
    },
    [meetingId, muting, t]
  );

  const handleRemove = useCallback(
    (identity: string) => {
      if (meetingId <= 0 || removing) return;
      Alert.alert(t('common.tip'), t('im.removeParticipant') + ` "${identity}"?`, [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: async () => {
            setRemoving(identity);
            try {
              await removeMeetingParticipant(meetingId, identity);
            } catch {
              Alert.alert(t('common.tip'), t('common.failed'));
            } finally {
              setRemoving(null);
            }
          },
        },
      ]);
    },
    [meetingId, removing, t]
  );

  const renderParticipant = useCallback(
    ({ item: p }: { item: any }) => (
      <View style={[S.panelItem, S.panelItemWithActions]}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          <IconIon name="person-outline" size={16} color="#fff" />
          <Text style={S.panelItemText}>{p.identity}</Text>
          {raisedHandParticipants.has(p.identity) && <Text style={S.raiseHandEmoji}> 🙌</Text>}
        </View>
        {isHost && (
          <View style={S.panelActions}>
            <Pressable
              style={S.panelActionBtn}
              onPress={() => handleMute(p.identity)}
              disabled={!!muting}
            >
              {muting === p.identity ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <IconIon name="mic-off-outline" size={16} color="#fff" />
              )}
            </Pressable>
            <Pressable
              style={[S.panelActionBtn, S.panelActionBtnDanger]}
              onPress={() => handleRemove(p.identity)}
              disabled={!!removing}
            >
              {removing === p.identity ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <IconIon name="person-remove-outline" size={16} color="#fff" />
              )}
            </Pressable>
          </View>
        )}
      </View>
    ),
    [isHost, muting, removing, raisedHandParticipants, handleMute, handleRemove]
  );

  const panelMaxHeight = SCREEN_HEIGHT * 0.6;

  return (
    <View style={[S.participantsPanel, { top: insets.top + 56, maxHeight: panelMaxHeight }]}>
      <Text style={S.panelTitle}>
        {t('im.participants')} ({pCount})
      </Text>
      <View style={S.panelItem}>
        <IconIon name="person" size={16} color="#27ae60" />
        <Text style={S.panelItemText}>{localIdentity}</Text>
        {raisedHandParticipants.has(localIdentity) && <Text style={S.raiseHandEmoji}> 🙌</Text>}
      </View>
      <FlatList
        data={participants}
        keyExtractor={(p) => p.sid}
        renderItem={renderParticipant}
        style={S.participantsList}
        contentContainerStyle={participants.length === 0 ? undefined : S.participantsListContent}
        showsVerticalScrollIndicator={true}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
      />
    </View>
  );
}

// ═══════════════════════════════════════
// RoomContent — rendered inside LiveKitRoom once connected
// ═══════════════════════════════════════
function RoomContent({ room, title, duration, onEndMeeting, onMinimize, insets, meetingId, isHost, hostIdentity }: {
  room: any; title: string; duration: number;
  onEndMeeting: () => void; onMinimize?: () => void; insets: { top: number; bottom: number };
  meetingId: number; isHost: boolean; hostIdentity: string | null;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [recording, setRecording] = useState(false);
  const [recordingEgressId, setRecordingEgressId] = useState<string | null>(null);
  const lk = getLk()!;
  const { useTracks, VideoTrack, isTrackReference, Track, RoomEvent, AudioSession } = lk;

  const allTracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: true });
  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [speaker, setSpeaker] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [pCount, setPCount] = useState(1);
  const [transcriptions, setTranscriptions] = useState<MeetingTranscriptionResp[]>([]);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showDanmaku, setShowDanmaku] = useState(false);
  const [lastShownDanmaku, setLastShownDanmaku] = useState<MeetingChatMessageResp | null>(null);
  const [danmakuVisible, setDanmakuVisible] = useState(false);
  const danmakuTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [chatMessages, setChatMessages] = useState<MeetingChatMessageResp[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [lastReadMessageId, setLastReadMessageId] = useState<number>(0);
  const [chatSending, setChatSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [chatFileSaving, setChatFileSaving] = useState<string | null>(null);
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [raisedHand, setRaisedHand] = useState(false);
  const [raisedHandParticipants, setRaisedHandParticipants] = useState<Set<string>>(new Set());
  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null);
  const [dominantSpeakerIdentity, setDominantSpeakerIdentity] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<'speaker' | 'gallery'>('speaker');
  const chatListRef = useRef<FlatList>(null);
  const facingRef = useRef<'user' | 'environment'>('user');
  const raiseHandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 商业级：计算应订阅视频的 identity 集合 */
  const getIdentitiesToSubscribeVideo = useCallback(() => {
    if (!room) return new Set<string>();
    const want = new Set<string>();
    const localId = room.localParticipant?.identity;
    if (localId) want.add(localId);
    const remotes = Array.from(room.remoteParticipants?.values() ?? []);
    remotes.forEach((p: any) => {
      const hasScreen = Array.from(p.videoTrackPublications?.values() ?? []).some(
        (pub: any) => pub.source === Track.Source.ScreenShare
      );
      if (hasScreen) want.add(p.identity);
    });
    if (hostIdentity) want.add(hostIdentity);
    if (dominantSpeakerIdentity) want.add(dominantSpeakerIdentity);
    if (pinnedIdentity) want.add(pinnedIdentity);
    remotes.forEach((p: any) => {
      if (p.attributes?.raiseHand === 'true' || p.attributes?.raisedHand === 'true') want.add(p.identity);
    });
    remotes.forEach((p: any) => {
      if (want.size >= MAX_SUBSCRIBED_VIDEOS) return;
      if (!want.has(p.identity)) want.add(p.identity);
    });
    return want;
  }, [room, hostIdentity, dominantSpeakerIdentity, pinnedIdentity]);

  const applySelectiveSubscription = useCallback(() => {
    if (!room) return;
    const wantVideo = getIdentitiesToSubscribeVideo();
    const process = (p: any) => {
      p.audioTrackPublications?.forEach((pub: any) => { try { pub.setSubscribed?.(true); } catch { /* */ } });
      p.videoTrackPublications?.forEach((pub: any) => {
        const isScreen = pub.source === Track.Source.ScreenShare;
        const shouldSub = isScreen || wantVideo.has(p.identity);
        try { pub.setSubscribed?.(shouldSub); } catch { /* */ }
      });
    };
    if (room.localParticipant) process(room.localParticipant);
    room.remoteParticipants?.forEach((p: any) => process(p));
  }, [room, getIdentitiesToSubscribeVideo]);

  useEffect(() => {
    if (!room) return;
    const onTrackPublished = (publication: any, participant: any) => {
      if (!participant || !publication) return;
      const wantVideo = getIdentitiesToSubscribeVideo();
      const isVideo = publication.kind === 'video';
      const isScreen = publication.source === Track.Source.ScreenShare;
      if (isVideo) {
        const shouldSub = isScreen || wantVideo.has(participant.identity);
        try { publication.setSubscribed?.(shouldSub); } catch { /* */ }
      } else {
        try { publication.setSubscribed?.(true); } catch { /* */ }
      }
    };
    room.on(RoomEvent.TrackPublished, onTrackPublished);
    return () => { room.off(RoomEvent.TrackPublished, onTrackPublished); };
  }, [room, getIdentitiesToSubscribeVideo]);

  useEffect(() => {
    if (!room) return;
    applySelectiveSubscription();
  }, [room, applySelectiveSubscription]);

  useEffect(() => {
    if (!room) return;
    const onActiveSpeakers = (speakers: any[]) => {
      const first = speakers?.[0];
      setDominantSpeakerIdentity(first?.identity ?? null);
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers);
    return () => { room.off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers); };
  }, [room]);

  useEffect(() => {
    applySelectiveSubscription();
  }, [dominantSpeakerIdentity, pinnedIdentity, raisedHandParticipants, applySelectiveSubscription]);

  // ── Poll transcriptions (when agent pushes to callback) ──
  useEffect(() => {
    if (!meetingId || meetingId <= 0) return;
    const poll = async () => {
      try {
        const list = await getTranscriptions(meetingId);
        setTranscriptions(list ?? []);
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => clearInterval(id);
  }, [meetingId]);

  // ── Poll chat messages (for modal or danmaku) ──
  useEffect(() => {
    if (!meetingId || meetingId <= 0) return;
    const poll = async () => {
      try {
        const list = await getMeetingChatMessages(meetingId, { limit: 100 });
        setChatMessages((prev) => {
          if (list.length === 0) return prev;
          const byId = new Map(prev.map((m) => [m.id, m]));
          list.forEach((m) => byId.set(m.id, m));
          return Array.from(byId.values()).sort((a, b) => a.id - b.id);
        });
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, [meetingId]);

  // ── Danmaku: show latest message on NEW chat only, auto-hide after 5s ──
  // Use lastMessageId as dep so we don't re-run on every poll (chatMessages ref changes every 2s)
  const lastMessageId = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1].id : 0;
  const DANMAKU_DURATION_MS = 5000;
  useEffect(() => {
    if (!showDanmaku || lastMessageId === 0) {
      setDanmakuVisible(false);
      return;
    }
    const latest = chatMessages.find((m) => m.id === lastMessageId) ?? chatMessages[chatMessages.length - 1];
    setLastShownDanmaku(latest);
    setDanmakuVisible(true);

    if (danmakuTimerRef.current) clearTimeout(danmakuTimerRef.current);
    danmakuTimerRef.current = setTimeout(() => {
      setDanmakuVisible(false);
      danmakuTimerRef.current = null;
    }, DANMAKU_DURATION_MS);

    return () => {
      if (danmakuTimerRef.current) {
        clearTimeout(danmakuTimerRef.current);
        danmakuTimerRef.current = null;
      }
    };
  }, [lastMessageId, showDanmaku]);

  // ── Mark chat as read when modal is open (user is viewing) ──
  useEffect(() => {
    if (showChatModal && chatMessages.length > 0) {
      const maxId = Math.max(...chatMessages.map((m) => m.id));
      setLastReadMessageId((prev) => Math.max(prev, maxId));
    }
  }, [showChatModal, chatMessages]);

  // ── Initial audio output (speaker for meetings) ──
  useEffect(() => {
    (async () => {
      try {
        await AudioSession.configureAudio({
          android: { preferredOutputList: ['speaker'] },
          ios: { defaultOutput: 'speaker' },
        });
      } catch { /* */ }
    })();
  }, [AudioSession]);

  // ── Participant tracking ──
  useEffect(() => {
    if (!room) return;
    const upd = () => setPCount(room.numParticipants + 1);
    upd();
    room.on(RoomEvent.ParticipantConnected, upd);
    room.on(RoomEvent.ParticipantDisconnected, upd);
    return () => { room.off(RoomEvent.ParticipantConnected, upd); room.off(RoomEvent.ParticipantDisconnected, upd); };
  }, [room, RoomEvent]);

  // ── Raise hand (participant attributes) ──
  const isRaised = (p: { identity: string; attributes?: Readonly<Record<string, string>>; metadata?: string }) => {
    if (p?.attributes?.raisedHand === 'true' || p?.attributes?.raiseHand === 'true') return true;
    if (p?.metadata) {
      try {
        const m = JSON.parse(p.metadata) as { raisedHand?: boolean };
        return m?.raisedHand === true;
      } catch { /* */ }
    }
    return false;
  };
  const syncRaisedHand = useCallback(() => {
    if (!room) return;
    const next = new Set<string>();
    const addIfRaised = (p: { identity: string; attributes?: Readonly<Record<string, string>>; metadata?: string }) => {
      if (p && isRaised(p)) next.add(p.identity);
    };
    addIfRaised(room.localParticipant);
    room.remoteParticipants?.forEach((p: any) => addIfRaised(p));
    setRaisedHandParticipants(next);
    setRaisedHand(room.localParticipant ? isRaised(room.localParticipant) : false);
  }, [room]);

  useEffect(() => {
    if (!room) return;
    syncRaisedHand();
    const onSync = () => {
      syncRaisedHand();
      applySelectiveSubscription();
    };
    room.on(RoomEvent.ParticipantAttributesChanged, onSync);
    room.on(RoomEvent.ParticipantMetadataChanged, onSync);
    room.on(RoomEvent.ParticipantConnected, onSync);
    room.on(RoomEvent.ParticipantDisconnected, onSync);
    return () => {
      room.off(RoomEvent.ParticipantAttributesChanged, onSync);
      room.off(RoomEvent.ParticipantMetadataChanged, onSync);
      room.off(RoomEvent.ParticipantConnected, onSync);
      room.off(RoomEvent.ParticipantDisconnected, onSync);
    };
  }, [room, RoomEvent, syncRaisedHand, applySelectiveSubscription]);

  // 举手防抖：组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (raiseHandDebounceRef.current) {
        clearTimeout(raiseHandDebounceRef.current);
        raiseHandDebounceRef.current = null;
      }
    };
  }, []);

  // ═══════════ Button handlers ═══════════

  const toggleMic = useCallback(async () => {
    if (!room?.localParticipant) return;
    const next = !muted;
    try { await room.localParticipant.setMicrophoneEnabled(!next); } catch { /* */ }
    setMuted(next);
  }, [room, muted]);

  const toggleCam = useCallback(async () => {
    if (!room?.localParticipant) return;
    const next = !camOn;
    try { await room.localParticipant.setCameraEnabled(next); } catch { /* */ }
    setCamOn(next);
  }, [room, camOn]);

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
    if (!room?.localParticipant) return;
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
  }, [room, Track]);

  const toggleRecording = useCallback(async () => {
    if (!meetingId || meetingId <= 0) return;
    try {
      if (recording && recordingEgressId) {
        await stopRecording(meetingId, recordingEgressId);
        setRecording(false);
        setRecordingEgressId(null);
      } else {
        const { egressId } = await startRecording(meetingId);
        setRecording(true);
        setRecordingEgressId(egressId);
      }
    } catch (e: any) {
      Alert.alert(t('common.tip'), e?.message ?? t('common.failed'));
    }
  }, [meetingId, recording, recordingEgressId, t]);

  useEffect(() => {
    if (!meetingId || !isHost) return;
    getRecordingStatus(meetingId).then((s) => {
      if (s.running && s.egressId) {
        setRecording(true);
        setRecordingEgressId(s.egressId);
      }
    }).catch(() => {});
  }, [meetingId, isHost]);

  const toggleScreenShare = useCallback(async () => {
    if (!room?.localParticipant) return;
    try {
      const isSharing = room.localParticipant.isScreenShareEnabled;
      await room.localParticipant.setScreenShareEnabled(!isSharing);
      setScreenSharing(!isSharing);
    } catch (e: any) {
      if (Platform.OS === 'ios') {
        Alert.alert(
          t('im.screenShare'),
          'iOS screen sharing requires Broadcast Extension configuration.',
        );
      }
    }
  }, [room, t]);

  const onEmojiPress = useCallback((emoji: string) => {
    setChatInput((prev) => prev + emoji);
  }, []);

  const onUploadProgress = useCallback((loaded: number, total: number) => {
    if (total > 0) setUploadProgress(Math.round((loaded / total) * 100));
  }, []);

  const handlePickImage = useCallback(async () => {
    if (!meetingId || meetingId <= 0 || chatSending) return;
    setShowEmojiPanel(false);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const a = result.assets[0];
      const fileSize = (a as { fileSize?: number }).fileSize ?? 0;
      if (fileSize > MAX_IMAGE_SIZE) {
        Alert.alert(t('common.tip'), t('meeting.chat.fileTooBig'));
        return;
      }
      setChatSending(true);
      setUploadProgress(0);
      const uploadResult = await uploadMeetingChatFile(
        meetingId,
        a.uri,
        a.fileName || 'image.jpg',
        (a as { mimeType?: string }).mimeType || 'image/jpeg',
        onUploadProgress
      );
      if (!uploadResult) {
        Alert.alert(t('common.tip'), t('common.failed'));
        return;
      }
      await sendMeetingChatMessage(meetingId, '', {
        msgType: 'IMAGE',
        attachmentUrl: uploadResult.url,
        attachmentName: uploadResult.name,
        attachmentSize: uploadResult.size,
        attachmentMime: uploadResult.mimeType,
      });
      const list = await getMeetingChatMessages(meetingId, { limit: 100 });
      setChatMessages(list);
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    } finally {
      setChatSending(false);
      setUploadProgress(0);
    }
  }, [meetingId, chatSending, onUploadProgress, t]);

  const handlePickFile = useCallback(async () => {
    if (!meetingId || meetingId <= 0 || chatSending) return;
    setShowEmojiPanel(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const a = result.assets[0];
      const fileSize = a.size ?? 0;
      if (fileSize > MAX_FILE_SIZE) {
        Alert.alert(t('common.tip'), t('meeting.chat.fileTooBig'));
        return;
      }
      setChatSending(true);
      setUploadProgress(0);
      const uploadResult = await uploadMeetingChatFile(
        meetingId,
        a.uri,
        a.name || 'file',
        a.mimeType || 'application/octet-stream',
        onUploadProgress
      );
      if (!uploadResult) {
        Alert.alert(t('common.tip'), t('common.failed'));
        return;
      }
      await sendMeetingChatMessage(meetingId, a.name || '', {
        msgType: 'FILE',
        attachmentUrl: uploadResult.url,
        attachmentName: uploadResult.name,
        attachmentSize: uploadResult.size,
        attachmentMime: uploadResult.mimeType,
      });
      const list = await getMeetingChatMessages(meetingId, { limit: 100 });
      setChatMessages(list);
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    } finally {
      setChatSending(false);
      setUploadProgress(0);
    }
  }, [meetingId, chatSending, onUploadProgress, t]);

  const handleSaveToMyCloud = useCallback(async (url: string, fileName: string) => {
    if (!url || chatFileSaving) return;
    setChatFileSaving(fileName);
    try {
      const result = await saveToMyCloud(url, fileName);
      if (result.ok) {
        Alert.alert(t('common.tip'), t('meeting.chat.savedToMyCloud'));
      } else {
        Alert.alert(t('common.tip'), result.error);
      }
    } finally {
      setChatFileSaving(null);
    }
  }, [chatFileSaving, t]);

  const sendChat = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || !meetingId || meetingId <= 0 || chatSending) return;
    setChatSending(true);
    try {
      await sendMeetingChatMessage(meetingId, text);
      setChatInput('');
      Keyboard.dismiss();
      const list = await getMeetingChatMessages(meetingId, { limit: 100 });
      setChatMessages(list);
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    } finally {
      setChatSending(false);
    }
  }, [meetingId, chatInput, chatSending, t]);

  const chatUnreadCount = chatMessages.filter((m) => m.id > lastReadMessageId).length;

  const toggleRaiseHand = useCallback(() => {
    if (!room?.localParticipant) return;
    const next = !raisedHand;
    setRaisedHand(next);
    setRaisedHandParticipants((prev) => {
      const identity = room.localParticipant?.identity;
      if (!identity) return prev;
      const nextSet = new Set(prev);
      if (next) nextSet.add(identity);
      else nextSet.delete(identity);
      return nextSet;
    });
    // 举手防抖：500ms 后同步到服务端，减少频繁举手/放下
    if (raiseHandDebounceRef.current) clearTimeout(raiseHandDebounceRef.current);
    raiseHandDebounceRef.current = setTimeout(async () => {
      raiseHandDebounceRef.current = null;
      try {
        if (typeof room.localParticipant.setAttributes === 'function') {
          await room.localParticipant.setAttributes({ raisedHand: next ? 'true' : '' });
        } else if (typeof room.localParticipant.setMetadata === 'function') {
          await room.localParticipant.setMetadata(JSON.stringify({ raisedHand: next }));
        }
      } catch (e: any) {
        setRaisedHand(next ? false : true);
        setRaisedHandParticipants((prev) => {
          const identity = room.localParticipant?.identity;
          if (!identity) return prev;
          const nextSet = new Set(prev);
          if (next) nextSet.delete(identity);
          else nextSet.add(identity);
          return nextSet;
        });
        const msg = e?.message ?? t('common.failed');
        const hint = /permission|metadata|unauthorized/i.test(String(msg))
          ? '\n' + t('im.raiseHandHint')
          : '';
        Alert.alert('', t('im.raiseHand') + ': ' + msg + hint);
      }
    }, 500);
  }, [room, raisedHand, t]);

  const handleInvite = useCallback(() => {
    if (!meetingId || meetingId <= 0) return;
    router.push({
      pathname: '/meeting/online-invite',
      params: { meetingId: String(meetingId), title },
    });
  }, [meetingId, title, router]);

  // ═══════════ Render ═══════════

  const cameraTracks = allTracks.filter(
    (tr: unknown) => isTrackReference(tr) && (tr as { source: string }).source === Track.Source.Camera
  );
  const screenTracks = allTracks.filter(
    (tr: unknown) => isTrackReference(tr) && (tr as { source: string }).source === Track.Source.ScreenShare
  );
  const participants = room?.remoteParticipants
    ? Array.from(room.remoteParticipants.values())
    : [];

  const priority = (tr: any) => {
    const identity = tr?.participant?.identity;
    const isScreen = tr?.source === Track.Source.ScreenShare;
    if (isScreen) return 0;
    if (identity === pinnedIdentity) return 1;
    if (identity === hostIdentity) return 2;
    if (identity === dominantSpeakerIdentity) return 3;
    if (raisedHandParticipants.has(identity)) return 4;
    return 5;
  };
  const sorted = [...screenTracks, ...cameraTracks].sort((a, b) => priority(a) - priority(b));
  const displayTracks = sorted.slice(0, MAX_RENDERED_VIDEOS);
  const mainTrack = displayTracks[0];
  const thumbnailTracks = displayTracks.slice(1, 1 + SPEAKER_THUMBNAIL_COUNT);
  const gridCols = displayTracks.length <= 1 ? 1 : displayTracks.length <= 4 ? 2 : 3;
  const tileSize = (SCREEN_WIDTH - 16) / gridCols - 8;
  const showLayoutToggle = displayTracks.length > 1;

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Recording indicator */}
      {recording && (
        <View style={S.recordingBadge}>
          <View style={S.recordingDot} />
          <Text style={S.recordingText}>{t('meeting.recording')}</Text>
        </View>
      )}

      {/* Top bar */}
      <View style={[S.topBar, { paddingTop: insets.top + 8 }]}>
        <Text style={S.titleText} numberOfLines={1}>{title}</Text>
        <View style={S.topBarRight}>
          {onMinimize && (
            <Pressable onPress={onMinimize} hitSlop={8}>
              <IconIon name="chevron-down" size={22} color="#fff" />
            </Pressable>
          )}
          <QualityDot room={room} />
          <Text style={S.topBarTime}>{fmtDur(duration)}</Text>
          <Text style={S.topBarSub}>{t('im.participantCount', { n: pCount })}</Text>
          <Pressable onPress={() => setShowParticipants(!showParticipants)} hitSlop={8}>
            <IconIon name="people" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Raised hand — 悬浮显示，不挤占视频区域 */}
      {raisedHandParticipants.size > 0 && (
        <View style={[S.raisedHandBanner, { top: insets.top + 52 }]}>
          <IconIon name="hand-left-outline" size={16} color="#facc15" />
          <Text style={S.raisedHandBannerText} numberOfLines={1}>
            {Array.from(raisedHandParticipants).join(', ')} {t('im.raisedHandList')}
          </Text>
        </View>
      )}

      {/* Video area: speaker (main+thumbnails) or gallery (grid) */}
      <View style={S.videoGrid}>
        {displayTracks.length === 0 ? (
          <View style={S.noVideoWrap}>
            <IconIon name="videocam-off-outline" size={48} color="#666" />
            <Text style={S.noVideoText}>{t('im.participantCount', { n: pCount })}</Text>
          </View>
        ) : layoutMode === 'speaker' && displayTracks.length > 1 ? (
          <View style={S.speakerLayout}>
            <View style={S.speakerMain}>
              {mainTrack && isTrackReference(mainTrack) && (
                <>
                  <VideoTrack trackRef={mainTrack} style={StyleSheet.absoluteFill} iosPIP={{ enabled: true }} />
                  <View style={S.videoLabel}>
                    <Text style={S.videoLabelText} numberOfLines={1}>
                      {(mainTrack as any).participant?.identity}
                      {raisedHandParticipants.has((mainTrack as any).participant?.identity) ? ' 🙌' : ''}
                    </Text>
                  </View>
                </>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={S.thumbnailStrip} contentContainerStyle={S.thumbnailStripContent}>
              {thumbnailTracks.map((trackRef, i) => {
                if (!isTrackReference(trackRef)) return null;
                const identity = (trackRef as any).participant?.identity ?? '';
                const src = (trackRef as any).source ?? '';
                const isScreen = src === Track.Source.ScreenShare;
                const isPinned = identity === pinnedIdentity;
                return (
                  <Pressable
                    key={`${identity}-${src}-${i}`}
                    style={[S.thumbnailTile, isPinned && S.thumbnailTilePinned]}
                    onPress={() => setPinnedIdentity((prev) => (prev === identity ? null : identity))}
                  >
                    <VideoTrack trackRef={trackRef} style={StyleSheet.absoluteFill} />
                    <View style={S.videoLabel}>
                      {isScreen && <IconIon name="desktop-outline" size={10} color="#fff" style={{ marginRight: 2 }} />}
                      <Text style={S.videoLabelText} numberOfLines={1}>{identity}</Text>
                      {raisedHandParticipants.has(identity) && <Text style={S.raiseHandEmoji}> 🙌</Text>}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <FlatList
            data={displayTracks}
            numColumns={gridCols}
            key={`grid-${gridCols}`}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={S.gridContent}
            renderItem={({ item: trackRef }) => {
              if (!isTrackReference(trackRef)) return null;
              const identity = (trackRef as { participant: { identity: string } }).participant.identity;
              const isScreen = (trackRef as { source: string }).source === Track.Source.ScreenShare;
              const isRaised = raisedHandParticipants.has(identity);
              return (
                <Pressable
                  style={[S.videoTile, { width: tileSize, height: tileSize * 0.75 }]}
                  onPress={() => layoutMode === 'gallery' && setPinnedIdentity((prev) => (prev === identity ? null : identity))}
                >
                  <VideoTrack trackRef={trackRef} style={StyleSheet.absoluteFill} />
                  <View style={S.videoLabel}>
                    {isScreen && <IconIon name="desktop-outline" size={10} color="#fff" style={{ marginRight: 3 }} />}
                    <Text style={S.videoLabelText} numberOfLines={1}>{identity}</Text>
                    {isRaised && <Text style={S.raiseHandEmoji}> 🙌</Text>}
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>

      {/* Participants panel */}
      {showParticipants && (
        <ParticipantsPanel
          participants={participants}
          localIdentity={room?.localParticipant?.identity ?? 'You'}
          pCount={pCount}
          insets={insets}
          meetingId={meetingId}
          isHost={isHost}
          raisedHandParticipants={raisedHandParticipants}
          t={t}
        />
      )}

      {/* Danmaku bar (latest message only, above control bar, auto-hide after 5s) */}
      {showDanmaku && danmakuVisible && lastShownDanmaku && (
        <View style={[S.danmakuBar, { bottom: insets.bottom + 220 }]}>
          <View style={S.danmakuRow}>
            <Text style={S.danmakuSender}>{lastShownDanmaku.senderName || String(lastShownDanmaku.senderId)}:</Text>
            <Text style={S.danmakuText} numberOfLines={1}>{lastShownDanmaku.content}</Text>
          </View>
        </View>
      )}

      {/* Subtitle bar (last 3 segments, from agent transcription callback) */}
      {showSubtitles && transcriptions.length > 0 && (
        <View style={[S.subtitleBar, { bottom: insets.bottom + 100 }]}>
          {transcriptions.slice(-3).map((tr) => (
            <View key={tr.id} style={S.subtitleRow}>
              <Text style={S.subtitleSpeaker}>{tr.speakerName || '?'}:</Text>
              <Text style={S.subtitleText}>{tr.textMainLang || tr.textOriginal}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Controls — 主控区：静音、摄像头、共享屏幕、邀请、更多（举手在更多内） */}
      <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <View style={S.controlRow}>
          <Ctrl icon={muted ? 'mic-off' : 'mic'} label={muted ? t('im.unmute') : t('im.mute')} active={muted} onPress={toggleMic} />
          <Ctrl icon={camOn ? 'videocam' : 'videocam-off'} label={camOn ? t('im.cameraOff') : t('im.cameraOn')} active={!camOn} onPress={toggleCam} />
          <Ctrl icon={screenSharing ? 'stop-circle-outline' : 'share-outline'} label={t('im.screenShare')} active={screenSharing} onPress={toggleScreenShare} />
          <Ctrl icon="person-add-outline" label={t('im.invite')} onPress={handleInvite} />
          {showLayoutToggle && (
            <Ctrl
              icon={layoutMode === 'speaker' ? 'grid-outline' : 'videocam-outline'}
              label={layoutMode === 'speaker' ? t('meeting.galleryView') : t('meeting.speakerView')}
              active={layoutMode === 'gallery'}
              onPress={() => setLayoutMode((m) => (m === 'speaker' ? 'gallery' : 'speaker'))}
            />
          )}
          <Ctrl
            icon="ellipsis-horizontal"
            label={t('im.more')}
            onPress={() => setShowMoreMenu(true)}
            badge={!showChatModal ? chatUnreadCount : 0}
          />
        </View>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>

      {/* 更多菜单 — 扬声器、翻转、字幕、录制 */}
      <Modal
        visible={showMoreMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMoreMenu(false)}
      >
        <Pressable style={S.moreOverlay} onPress={() => setShowMoreMenu(false)}>
          <Pressable style={[S.morePanel, { paddingBottom: insets.bottom + 16 }]} onPress={(e) => e.stopPropagation()}>
            <View style={S.moreHandle} />
            <View style={S.moreTitleRow}>
              <Text style={S.moreTitle}>{t('im.more')}</Text>
            </View>
            <View style={S.moreOptions}>
              <Pressable
                style={S.moreOption}
                onPress={() => toggleSpeaker()}
              >
                <View style={[S.moreOptionIcon, !speaker && S.moreOptionIconActive]}>
                  <IconIon name={speaker ? 'volume-high' : 'volume-low'} size={22} color={speaker ? '#fff' : '#333'} />
                </View>
                <Text style={S.moreOptionLabel}>{speaker ? t('im.speakerOn') : t('im.speakerOff')}</Text>
              </Pressable>
              <Pressable
                style={S.moreOption}
                onPress={() => flipCam()}
                disabled={!camOn}
              >
                <View style={[S.moreOptionIcon, { opacity: camOn ? 1 : 0.4 }]}>
                  <IconIon name="camera-reverse" size={22} color="#fff" />
                </View>
                <Text style={S.moreOptionLabel}>{t('im.flipCamera')}</Text>
              </Pressable>
              <Pressable
                style={S.moreOption}
                onPress={() => setShowSubtitles(!showSubtitles)}
              >
                <View style={[S.moreOptionIcon, showSubtitles && S.moreOptionIconActive]}>
                  <IconIon name="text-outline" size={22} color={showSubtitles ? '#333' : '#fff'} />
                </View>
                <Text style={S.moreOptionLabel}>{t('im.subtitles')}</Text>
              </Pressable>
              <Pressable
                style={S.moreOption}
                onPress={() => {
                  setShowMoreMenu(false);
                  setShowChatModal(true);
                }}
              >
                <View style={S.moreOptionIcon}>
                  <IconIon name="chatbubble-outline" size={22} color="#fff" />
                </View>
                <Text style={S.moreOptionLabel}>{t('im.meetingChat')}</Text>
                {chatUnreadCount > 0 && (
                  <View style={S.moreOptionBadge}>
                    <Text style={S.moreOptionBadgeText}>{chatUnreadCount > 99 ? '99+' : chatUnreadCount}</Text>
                  </View>
                )}
              </Pressable>
              <Pressable
                style={S.moreOption}
                onPress={() => setShowDanmaku(!showDanmaku)}
              >
                <View style={[S.moreOptionIcon, showDanmaku && S.moreOptionIconActive]}>
                  <IconIon name="chatbubbles-outline" size={22} color={showDanmaku ? '#333' : '#fff'} />
                </View>
                <Text style={S.moreOptionLabel}>{t('im.danmaku')}</Text>
              </Pressable>
              <TouchableOpacity
                style={S.moreOption}
                onPress={() => toggleRaiseHand()}
                activeOpacity={0.6}
              >
                <View style={[S.moreOptionIcon, raisedHand && S.moreOptionIconActive]}>
                  <IconIon name="hand-left-outline" size={22} color={raisedHand ? '#333' : '#fff'} />
                </View>
                <Text style={S.moreOptionLabel}>
                  {raisedHand ? t('im.lowerHand') : t('im.raiseHand')}
                </Text>
              </TouchableOpacity>
              {isHost && (
                <Pressable
                  style={S.moreOption}
                  onPress={() => toggleRecording()}
                >
                  <View style={[S.moreOptionIcon, recording && S.moreOptionIconDanger]}>
                    <IconIon name="ellipse" size={22} color="#fff" />
                  </View>
                  <Text style={S.moreOptionLabel}>{recording ? t('meeting.stopRecording') : t('meeting.startRecording')}</Text>
                </Pressable>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Chat modal — 腾讯会议风格底部抽屉 */}
      <Modal
        visible={showChatModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowChatModal(false)}
      >
        <KeyboardAvoidingView
          style={S.chatModalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
        >
          <Pressable style={S.chatModalBackdrop} onPress={() => setShowChatModal(false)} />
          <View style={[S.chatModalPanel, { paddingBottom: insets.bottom + 16 }]}>
            <View style={S.chatModalHeader}>
              <Text style={S.chatModalTitle}>{t('im.meetingChat')}</Text>
              <Pressable onPress={() => setShowChatModal(false)} hitSlop={12}>
                <IconIon name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            <FlatList
              ref={chatListRef}
              data={chatMessages}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={S.chatListContent}
              onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: true })}
              ListEmptyComponent={
                <View style={S.chatEmpty}>
                  <IconIon name="chatbubbles-outline" size={48} color="#555" />
                  <Text style={S.chatEmptyText}>{t('im.noMessages')}</Text>
                </View>
              }
              renderItem={({ item }) => (
                <View style={S.chatBubble}>
                  <Text style={S.chatBubbleSender}>{item.senderName || String(item.senderId)}</Text>
                  {item.msgType === 'IMAGE' && item.attachmentUrl ? (
                    <>
                      <Image
                        source={{ uri: item.attachmentUrl }}
                        style={S.chatBubbleImage}
                        resizeMode="cover"
                      />
                      {item.content ? <Text style={S.chatBubbleContent}>{item.content}</Text> : null}
                      <Pressable
                        style={S.chatSaveBtn}
                        onPress={() => handleSaveToMyCloud(item.attachmentUrl!, item.attachmentName || 'image.jpg')}
                        disabled={!!chatFileSaving}
                      >
                        <IconIon name="cloud-upload-outline" size={16} color="#7dd3fc" />
                        <Text style={S.chatSaveBtnText}>
                          {chatFileSaving === (item.attachmentName || 'image.jpg')
                            ? t('common.loading')
                            : t('meeting.chat.saveToMyCloud')}
                        </Text>
                      </Pressable>
                    </>
                  ) : item.msgType === 'FILE' && item.attachmentUrl ? (
                    <>
                      <Pressable
                        style={S.chatFileRow}
                        onPress={() => handleSaveToMyCloud(item.attachmentUrl!, item.attachmentName || 'file')}
                        disabled={!!chatFileSaving}
                      >
                        <IconIon name="document-outline" size={24} color="#7dd3fc" />
                        <Text style={S.chatFileLabel} numberOfLines={1}>
                          {item.attachmentName || item.content || t('meeting.chat.file')}
                        </Text>
                        <Text style={S.chatSaveBtnText}>
                          {chatFileSaving === (item.attachmentName || 'file')
                            ? t('common.loading')
                            : t('meeting.chat.saveToMyCloud')}
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <Text style={S.chatBubbleContent}>{item.content}</Text>
                  )}
                </View>
              )}
            />
            <View style={S.chatInputRow}>
              <TouchableOpacity
                style={S.chatEmojiBtn}
                onPress={handlePickImage}
                activeOpacity={0.6}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                disabled={chatSending}
              >
                <IconIon name="image-outline" size={24} color="#888" />
              </TouchableOpacity>
              <TouchableOpacity
                style={S.chatEmojiBtn}
                onPress={handlePickFile}
                activeOpacity={0.6}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                disabled={chatSending}
              >
                <IconIon name="document-outline" size={24} color="#888" />
              </TouchableOpacity>
              <TouchableOpacity
                style={S.chatEmojiBtn}
                onPress={() => setShowEmojiPanel((p) => !p)}
                activeOpacity={0.6}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <IconIon
                  name="happy-outline"
                  size={24}
                  color={showEmojiPanel ? '#07C160' : '#888'}
                />
              </TouchableOpacity>
              <SafeTextInput
                style={S.chatInput}
                placeholder={t('im.sendMessagePlaceholder')}
                placeholderTextColor="#888"
                value={chatInput}
                onChangeText={setChatInput}
                multiline
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={sendChat}
                onFocus={() => setShowEmojiPanel(false)}
              />
              <Pressable
                style={[S.chatSendBtn, (!chatInput.trim() || chatSending) && S.chatSendBtnDisabled]}
                onPress={sendChat}
                disabled={!chatInput.trim() || chatSending}
              >
                {chatSending ? (
                  <View style={S.chatSendProgress}>
                    {uploadProgress > 0 && uploadProgress < 100 ? (
                      <Text style={S.chatSendProgressText}>{uploadProgress}%</Text>
                    ) : (
                      <ActivityIndicator size="small" color="#fff" />
                    )}
                  </View>
                ) : (
                  <IconIon name="send" size={20} color="#fff" />
                )}
              </Pressable>
            </View>
            {showEmojiPanel && (
              <View style={[S.chatEmojiPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <ScrollView
                  style={S.chatEmojiScroll}
                  contentContainerStyle={S.chatEmojiGrid}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {EMOJI_LIST.map((emoji, index) => (
                    <TouchableOpacity
                      key={`${emoji}-${index}`}
                      style={S.chatEmojiItem}
                      onPress={() => onEmojiPress(emoji)}
                      activeOpacity={0.5}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                      <Text style={S.chatEmojiChar}>{emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// ═══════════════════════════════════════
// Main screen
// ═══════════════════════════════════════
export default function OnlineMeetingRoomScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const routeParams = useLocalSearchParams<{
    meetingId: string;
    roomName: string;
    token: string;
    serverUrl: string;
    title?: string;
  }>();
  const params = override ? override.params : routeParams;

  const meetingId = params.meetingId ? Number(params.meetingId) : 0;
  const token = params.token ?? '';
  const serverUrl = toWsUrl(params.serverUrl ?? '');
  const title = params.title ?? t('im.meetingRoom');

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

  useScreenAwake();

  const lk = getLk();

  if (!isHarmony && !roomRef.current && lk) {
    roomRef.current = new lk.Room({
      adaptiveStream: { pixelDensity: 'screen' },
    });
  }

  // Fetch meeting to determine host and hostIdentity for selective subscription
  useEffect(() => {
    if (meetingId <= 0) return;
    getMeeting(meetingId)
      .then((m) => {
        setIsHost(m.organizerId === getUserId());
        setHostIdentity(m.organizerId ? `admin:${m.organizerId}` : null);
      })
      .catch(() => { setIsHost(false); setHostIdentity(null); });
  }, [meetingId]);

  // Duration timer
  useEffect(() => {
    if (roomReady) {
      durRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => { if (durRef.current) clearInterval(durRef.current); };
  }, [roomReady]);

  // Audio session lifecycle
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

  // Room cleanup on unmount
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
            pubs.forEach((pub: any) => { try { pub.track?.stop?.(); } catch { /* */ } });
          }
          try { await lp.setMicrophoneEnabled(false); } catch { /* */ }
          try { await lp.setCameraEnabled(false); } catch { /* */ }
        }
      } catch { /* */ }
      try { await room.disconnect(true); } catch { /* */ }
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
  }, [meetingCtx]);

  const onLkDisconnected = useCallback(() => {
    roomReadyRef.current = false;
    setRoomReady(false);
    // 不在此处直接结束：由 room 事件监听器根据 reason 决定是否 handleEndMeeting
  }, []);

  const onLkError = useCallback((e: Error) => {
    roomReadyRef.current = false;
    setRoomReady(false);
    setIsReconnecting(false);
    setErr(e?.message ?? t('im.callFailed'));
  }, [t]);

  // Token 定期刷新（会议 token 通常 1h 过期，每 50 分钟刷新一次）
  useEffect(() => {
    if (meetingId <= 0 || !roomRef.current) return;
    const interval = setInterval(async () => {
      try {
        const room = roomRef.current;
        if (!room || room.state !== 'connected') return;
        const resp = await getMeetingToken(meetingId);
        await room.reconnect(resp.token);
      } catch (_) {}
    }, 50 * 60 * 1000);
    return () => clearInterval(interval);
  }, [meetingId]);

  // Room 事件：区分用户挂断 vs 网络断开，支持重连与 Token 刷新
  useEffect(() => {
    const room = roomRef.current;
    const m = getLk();
    if (!room || !m || !m.RoomEvent) return;
    const { RoomEvent, DisconnectReason } = m;
    const onDisconnected = (arg?: number | { reason?: number }) => {
      const reason = typeof arg === 'object' && arg?.reason !== undefined ? arg.reason : arg;
      const clientInitiated = DisconnectReason?.CLIENT_INITIATED ?? LK_DISCONNECT_CLIENT_INITIATED;
      if (reason === clientInitiated) {
        handleEndMeeting();
      } else {
        setIsReconnecting(true);
        setRoomReady(false);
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

  // ── HarmonyOS fallback ──
  if (isHarmony) {
    return (
      <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" />
        <View style={S.centerArea}>
          <IconIon name="videocam-outline" size={64} color="#555" />
          <Text style={S.statusText}>{t('im.callHarmonyPlaceholder')}</Text>
        </View>
        <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
          <HangUp onPress={handleEndMeeting} label={t('im.endCall')} />
        </View>
      </View>
    );
  }

  // ── Error state（音频未就绪，如 SDK 加载失败）─ 含重试
  if (err && !audioReady) {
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
          <HangUp onPress={handleEndMeeting} label={t('im.endCall')} />
        </View>
      </View>
    );
  }

  // ── Loading state ──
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
        video={roomReady}
        connectOptions={{ autoSubscribe: false }}
        onConnected={onLkConnected}
        onDisconnected={onLkDisconnected}
        onError={onLkError}
      >
        {roomReady && roomRef.current ? (
          <RoomContent
            room={roomRef.current}
            title={title}
            duration={duration}
            onEndMeeting={handleEndMeeting}
            onMinimize={override?.onMinimize}
            insets={insets}
            meetingId={meetingId}
            isHost={isHost}
            hostIdentity={hostIdentity}
          />
        ) : null}
      </LiveKitRoom>

      {/* Connecting overlay */}
      {!roomReady && !err && !isReconnecting && (
        <View style={[StyleSheet.absoluteFill, S.overlay]}>
          <View style={S.overlayContent}>
            <View style={S.ringWrap}>
              <PulseRings />
              <View style={S.avatarLg}>
                <IconIon name="videocam" size={44} color="#fff" />
              </View>
            </View>
            <Text style={S.meetingTitle}>{title}</Text>
            <Text style={S.subStatus}>{t('im.connecting')}</Text>
          </View>
          <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
            <HangUp onPress={handleEndMeeting} label={t('im.endCall')} />
          </View>
        </View>
      )}

      {/* Reconnecting overlay */}
      {isReconnecting && (
        <View style={[StyleSheet.absoluteFill, S.overlay]}>
          <View style={S.overlayContent}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={[S.meetingTitle, { marginTop: 16 }]}>{title}</Text>
            <Text style={S.subStatus}>{t('im.reconnecting')}</Text>
          </View>
          <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
            <HangUp onPress={handleEndMeeting} label={t('im.endCall')} />
          </View>
        </View>
      )}

      {/* Error overlay (while audio is ready but room failed) — 含重试按钮 */}
      {err && audioReady && !isReconnecting && (
        <View style={[StyleSheet.absoluteFill, S.overlay]}>
          <View style={S.overlayContent}>
            <IconIon name="alert-circle-outline" size={48} color="#e74c3c" />
            <Text style={[S.statusText, { marginTop: 16 }]}>{err}</Text>
            <Pressable
              style={({ pressed }) => [
                { marginTop: 24, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.2)' },
                pressed && { opacity: 0.8 },
              ]}
              onPress={async () => {
                setErr(null);
                try {
                  const newToken = meetingId > 0 ? (await getMeetingToken(meetingId)).token : token;
                  await roomRef.current?.connect(serverUrl, newToken);
                } catch (e) {
                  setErr((e as Error)?.message ?? t('im.callFailed'));
                }
              }}
            >
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>{t('im.retry')}</Text>
            </Pressable>
          </View>
          <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
            <HangUp onPress={handleEndMeeting} label={t('im.endCall')} />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  titleText: { fontSize: 16, fontWeight: '600', color: '#fff', flex: 1, marginRight: 12 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topBarTime: { fontSize: 14, fontWeight: '600', color: '#fff', fontVariant: ['tabular-nums'] },
  topBarSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  qualityDot: { width: 8, height: 8, borderRadius: 4 },

  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusText: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', paddingHorizontal: 32, marginTop: 12 },

  videoGrid: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  gridContent: { padding: 8, gap: 8 },
  speakerLayout: { flex: 1, padding: 8 },
  speakerMain: { flex: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: '#222', marginBottom: 8 },
  thumbnailStrip: { maxHeight: 100 },
  thumbnailStripContent: { flexDirection: 'row', gap: 8, paddingHorizontal: 8 },
  thumbnailTile: { width: 80, height: 60, borderRadius: 6, overflow: 'hidden', backgroundColor: '#333' },
  thumbnailTilePinned: { borderWidth: 2, borderColor: '#4ade80' },
  videoTile: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#222', margin: 4 },
  videoLabel: {
    position: 'absolute', bottom: 4, left: 4,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  videoLabelText: { fontSize: 11, color: '#fff' },
  raiseHandEmoji: { fontSize: 14 },
  noVideoWrap: { alignItems: 'center', justifyContent: 'center' },
  noVideoText: { marginTop: 12, fontSize: 14, color: '#666' },
  raisedHandBanner: {
    position: 'absolute',
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 20,
    zIndex: 10,
    maxWidth: SCREEN_WIDTH - 80,
  },
  raisedHandBannerText: { fontSize: 12, color: '#facc15', fontWeight: '500' },

  participantsPanel: {
    position: 'absolute', right: 12, width: 200,
    backgroundColor: 'rgba(0,0,0,0.85)', borderRadius: 12, padding: 12,
  },
  participantsList: { flex: 1, minHeight: 0 },
  participantsListContent: { paddingBottom: 8 },
  panelTitle: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 8 },
  panelItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  panelItemWithActions: { justifyContent: 'space-between' },
  panelItemText: { fontSize: 13, color: '#ddd' },
  panelActions: { flexDirection: 'row', gap: 4 },
  panelActionBtn: {
    width: 32, height: 32, borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center',
  },
  panelActionBtnDanger: { backgroundColor: 'rgba(231,76,60,0.6)' },

  controlBar: { paddingTop: 16, alignItems: 'center' },
  controlRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 24, flexWrap: 'wrap' },

  ctrlBtn: { alignItems: 'center', width: 60 },
  ctrlCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center',
    position: 'relative' as const,
  },
  ctrlCircleActive: { backgroundColor: '#fff' },
  ctrlCircleDanger: { backgroundColor: '#e74c3c' },
  ctrlBadge: {
    position: 'absolute', top: -4, right: -4,
    minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  ctrlBadgeText: { fontSize: 10, color: '#fff', fontWeight: '600' },
  ctrlLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6, textAlign: 'center' },
  ctrlLabelActive: { color: '#fff' },

  hangUpRow: { alignItems: 'center' },
  hangUpBtn: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: '#e74c3c',
    justifyContent: 'center', alignItems: 'center',
  },
  hangUpLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 6 },

  subtitleBar: {
    position: 'absolute', left: 12, right: 12,
    backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 8, padding: 10,
    maxHeight: 90,
  },
  subtitleRow: { flexDirection: 'row', marginBottom: 4, flexWrap: 'wrap' },
  subtitleSpeaker: { fontSize: 12, color: '#7dd3fc', fontWeight: '600', marginRight: 4 },
  subtitleText: { fontSize: 13, color: '#fff', flex: 1 },

  overlay: { backgroundColor: '#111', justifyContent: 'space-between' },
  overlayContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  ringWrap: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  avatarLg: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  meetingTitle: { fontSize: 22, fontWeight: '600', color: '#fff', marginBottom: 6 },
  subStatus: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8 },

  recordingBadge: {
    position: 'absolute', top: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center' as const,
    backgroundColor: 'rgba(231,76,60,0.9)', paddingVertical: 6, zIndex: 10,
  },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff', marginRight: 8 },
  recordingText: { fontSize: 12, color: '#fff', fontWeight: '600' },

  moreOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end',
  },
  morePanel: {
    backgroundColor: '#1a1a1a', borderTopLeftRadius: 16, borderTopRightRadius: 16,
    paddingTop: 12, paddingHorizontal: 20,
  },
  moreHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)',
    alignSelf: 'center', marginBottom: 16,
  },
  moreTitleRow: { marginBottom: 8 },
  moreTitle: { fontSize: 16, fontWeight: '600', color: '#fff' },
  moreOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'flex-start' },
  moreOption: { alignItems: 'center', width: 72, position: 'relative' as const },
  moreOptionIcon: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center',
  },
  moreOptionIconActive: { backgroundColor: '#fff' },
  moreOptionIconDanger: { backgroundColor: '#e74c3c' },
  moreOptionLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 8, textAlign: 'center' },
  moreOptionBadge: {
    position: 'absolute', top: 0, right: 0,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  moreOptionBadgeText: { fontSize: 10, color: '#fff', fontWeight: '600' },

  danmakuBar: {
    position: 'absolute', left: 12, right: 12,
    backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 8, padding: 10, maxHeight: 80,
  },
  danmakuRow: { flexDirection: 'row', marginBottom: 4, flexWrap: 'wrap' },
  danmakuSender: { fontSize: 12, color: '#7dd3fc', fontWeight: '600', marginRight: 4 },
  danmakuText: { fontSize: 13, color: '#fff', flex: 1 },

  chatModalOverlay: { flex: 1, justifyContent: 'flex-end' },
  chatModalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  chatModalPanel: {
    backgroundColor: '#1a1a1a', borderTopLeftRadius: 16, borderTopRightRadius: 16,
    maxHeight: '70%', minHeight: 300,
  },
  chatModalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  chatModalTitle: { fontSize: 18, fontWeight: '600', color: '#fff' },
  chatListContent: { flexGrow: 1, padding: 16, paddingBottom: 8 },
  chatEmpty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 48 },
  chatEmptyText: { fontSize: 14, color: '#888', marginTop: 12 },
  chatBubble: {
    backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 12, marginBottom: 8, maxWidth: '90%',
  },
  chatBubbleSender: { fontSize: 12, color: '#7dd3fc', marginBottom: 4 },
  chatBubbleContent: { fontSize: 15, color: '#fff' },
  chatBubbleImage: { width: 160, height: 120, borderRadius: 8, marginVertical: 4 },
  chatFileRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', marginTop: 4,
  },
  chatFileLabel: { flex: 1, fontSize: 14, color: '#fff' },
  chatSaveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8,
    backgroundColor: 'rgba(125,211,252,0.2)', borderRadius: 8,
  },
  chatSaveBtnText: { fontSize: 12, color: '#7dd3fc' },
  chatSendProgress: { minWidth: 24, alignItems: 'center' },
  chatSendProgressText: { fontSize: 10, color: '#fff' },
  chatInputRow: {
    flexDirection: 'row', alignItems: 'flex-end', padding: 12, gap: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)',
  },
  chatEmojiBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  chatInput: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#fff', maxHeight: 100,
  },
  chatEmojiPanel: {
    height: 200, backgroundColor: 'rgba(30,30,30,0.98)',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
  },
  chatEmojiScroll: { flex: 1, minHeight: 0 },
  chatEmojiGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingVertical: 12, gap: 4 },
  chatEmojiItem: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  chatEmojiChar: { fontSize: 26 },
  chatSendBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#007AFF',
    justifyContent: 'center', alignItems: 'center',
  },
  chatSendBtnDisabled: { opacity: 0.4 },
});
