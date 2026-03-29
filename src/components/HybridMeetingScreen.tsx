/**
 * HybridMeetingScreen — 混合会议屏幕（鸿蒙专用）
 * 隐藏 WebView 跑 LiveKit WebRTC 连接 + 视频渲染
 * RN 原生组件叠加控制 UI，与 iOS/Android 一致
 */
import React, { useCallback, useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform,
  FlatList,
  TextInput,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { IconIon } from '@/src/platform/IconIon';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { getTabSwitchGuardRef } from '@/src/utils/tabSwitchGuard';
import { getHeadlessMeetingHtml } from './meetingHeadlessHtml';
import { refreshMeetingToken } from '@/src/services/meeting/online';
import {
  getMeetingChatMessages,
  sendMeetingChatMessage,
  getTranscriptions,
  startRecording,
  stopRecording,
  getRecordingStatus,
} from '@/src/services/meeting/meetingDetail';
import { imCallStyles } from '@/src/components/im/ImCallStyles';
import { MeetingMoreMenu } from '@/src/components/meeting/MeetingMoreMenu';
import { ParticipantsPanel } from '@/src/components/meeting/ParticipantsPanel';
import { MeetingStyles } from '@/src/components/meeting/MeetingStyles';
import { Ctrl } from '@/src/components/meeting/MeetingControlBar';
import { HangUp } from '@/src/components/meeting/MeetingOverlays';
import { OnlineInviteSheet } from '@/src/components/meeting/OnlineInviteSheet';

function toWsUrl(url: string): string {
  let s = (url || '').trim() || 'http://localhost:7880';
  if (__DEV__ && ((Platform.OS as string) === 'harmony' || Platform.OS === 'android')) {
    s = s
      .replace(/^http:\/\/localhost(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^http:\/\/127\.0\.0\.1(:\d+)?/i, 'http://10.0.2.2$1')
      .replace(/^ws:\/\/localhost(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^ws:\/\/127\.0\.0\.1(:\d+)?/i, 'ws://10.0.2.2$1')
      .replace(/^wss:\/\/localhost(:\d+)?/i, 'wss://10.0.2.2$1')
      .replace(/^wss:\/\/127\.0\.0\.1(:\d+)?/i, 'wss://10.0.2.2$1');
  }
  if (s.startsWith('wss://') || s.startsWith('ws://')) return s;
  if (s.startsWith('https://')) return 'wss://' + s.slice(8);
  if (s.startsWith('http://')) return 'ws://' + s.slice(7);
  return s;
}

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return `${h}:${mm < 10 ? '0' : ''}${mm}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++)
    h = ((h << 5) - h + name.charCodeAt(i)) | 0;
  const colors = ['#4ade80', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];
  return colors[Math.abs(h) % colors.length];
}

export function HybridMeetingScreen() {
  const override = useMeetingParamsOverride();
  const meetingCtx = useMeetingContextOptional();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const isMountedRef = useRef(true);
  const onEndCalledRef = useRef(false);
  const lastHeartbeatRef = useRef<number>(0);
  const webViewRef = useRef<WebView>(null);

  const onMinimize = override?.onMinimize;
  const onEnd = override?.onEnd;
  const params = override?.params;
  const meetingId = params?.meetingId ? Number(params.meetingId) : 0;
  const minimized = meetingCtx?.state?.minimized ?? false;
  const meetingStartTimeMs = meetingCtx?.state?.meetingStartTimeMs ?? 0;

  // UI state
  const [loading, setLoading] = useState(true);
  const [connectionState, setConnectionState] = useState<string>('connecting');
  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState((params?.mode ?? 'audio') === 'video');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [participants, setParticipants] = useState<any[]>([]);
  const [duration, setDuration] = useState(0);

  // Panel state
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(false);
  const [showDanmaku, setShowDanmaku] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [subtitles, setSubtitles] = useState<any[]>([]);
  const [danmakuMessages, setDanmakuMessages] = useState<any[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingEgressId, setRecordingEgressId] = useState('');
  const [screenSharing, setScreenSharing] = useState(false);
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'speaker' | 'gallery'>('speaker');

  // Compute raised hand participants for banner + shared components
  const raisedHandParticipants = useMemo(() => {
    const s = new Set<string>();
    for (const p of participants) {
      if (p.handRaised) s.add(p.identity || p.name);
    }
    return s;
  }, [participants]);

  const localIdentity = participants.length > 0 ? (participants[0].identity || 'You') : 'You';
  const remoteParticipants = useMemo(() => participants.slice(1), [participants]);

  useEffect(() => { return () => { isMountedRef.current = false; }; }, []);

  useEffect(() => {
    onEndCalledRef.current = false;
    lastHeartbeatRef.current = Date.now();
  }, [params?.roomName, params?.meetingId, params?.callId]);

  // Duration timer
  useEffect(() => {
    if (meetingStartTimeMs <= 0) { setDuration(0); return; }
    const update = () => setDuration(Math.floor((Date.now() - meetingStartTimeMs) / 1000));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [meetingStartTimeMs]);

  // Send command to WebView
  const sendCmd = useCallback((cmd: string, args: Record<string, any> = {}) => {
    const script = `(function(){if(typeof window.__meetingCmd==='function'){window.__meetingCmd('${cmd}',${JSON.stringify(args)});}})();true;`;
    webViewRef.current?.injectJavaScript(script);
  }, []);

  // Control handlers
  const toggleMic = useCallback(() => {
    const next = !muted;
    setMuted(next);
    sendCmd('toggleMic', { enabled: !next });
  }, [muted, sendCmd]);

  const toggleCam = useCallback(() => {
    if ((params?.mode ?? 'audio') !== 'video') return;
    const next = !camOn;
    setCamOn(next);
    sendCmd('toggleCam', { enabled: next });
  }, [camOn, params?.mode, sendCmd]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerOn(!speakerOn);
    // Speaker toggle is handled purely in RN (WebView audio stays on)
  }, [speakerOn]);

  const flipCam = useCallback(() => {
    sendCmd('flipCam');
  }, [sendCmd]);

  const handleHangup = useCallback(() => {
    sendCmd('hangup');
  }, [sendCmd]);

  const handleRaiseHand = useCallback(() => {
    const next = !isHandRaised;
    setIsHandRaised(next);
    sendCmd('raiseHand', { raised: next });
  }, [isHandRaised, sendCmd]);

  const isHarmony = (Platform.OS as string) === 'harmony';

  const handleToggleScreenShare = useCallback(() => {
    const next = !screenSharing;
    setScreenSharing(next);
    sendCmd('screenShare', { enabled: next });
  }, [screenSharing, sendCmd]);

  const handleInvite = useCallback(() => {
    if (meetingId <= 0) return;
    setShowInviteSheet(true);
  }, [meetingId]);

  const showLayoutToggle = participants.length > 1;

  // Chat & meeting features
  const loadChatMessages = useCallback(async () => {
    if (meetingId <= 0) return;
    try {
      const list = await getMeetingChatMessages(meetingId);
      setChatMessages(list);
    } catch {}
  }, [meetingId]);

  useEffect(() => {
    if ((showChat || showDanmaku) && meetingId > 0) {
      loadChatMessages();
      const interval = setInterval(loadChatMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [showChat, showDanmaku, meetingId, loadChatMessages]);

  useEffect(() => {
    if (showDanmaku && chatMessages.length > 0) {
      const latest = chatMessages.slice(-5).map(msg => ({
        id: msg.id, text: `${msg.senderName}: ${msg.content}`, timestamp: Date.now(),
      }));
      setDanmakuMessages(latest);
    }
  }, [showDanmaku, chatMessages]);

  const handleSendChat = useCallback(async () => {
    if (!chatInput.trim() || meetingId <= 0) return;
    try {
      await sendMeetingChatMessage(meetingId, chatInput.trim());
      setChatInput('');
      await loadChatMessages();
    } catch {}
  }, [chatInput, meetingId, loadChatMessages]);

  const loadSubtitles = useCallback(async () => {
    if (meetingId <= 0) return;
    try {
      const list = await getTranscriptions(meetingId);
      setSubtitles(list);
    } catch {}
  }, [meetingId]);

  useEffect(() => {
    if (showSubtitles && meetingId > 0) {
      loadSubtitles();
      const interval = setInterval(loadSubtitles, 2000);
      return () => clearInterval(interval);
    }
  }, [showSubtitles, meetingId, loadSubtitles]);

  const handleToggleRecording = useCallback(async () => {
    if (meetingId <= 0) return;
    try {
      if (isRecording && recordingEgressId) {
        await stopRecording(meetingId, recordingEgressId);
        setIsRecording(false);
        setRecordingEgressId('');
      } else {
        const result = await startRecording(meetingId);
        setIsRecording(true);
        setRecordingEgressId(result.egressId);
      }
    } catch {}
  }, [meetingId, isRecording, recordingEgressId]);

  useEffect(() => {
    if (meetingId > 0) {
      getRecordingStatus(meetingId).then(status => {
        setIsRecording(status.running ?? false);
        setRecordingEgressId(status.egressId ?? '');
      }).catch(() => {});
    }
  }, [meetingId]);

  // WebView message handler
  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      if (!isMountedRef.current) return;
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data?.type === 'heartbeat') {
          lastHeartbeatRef.current = Date.now();
          return;
        }
        if (data?.type === 'state-change') {
          setConnectionState(data.state);
          return;
        }
        if (data?.type === 'token-refresh-request') {
          const mid = params?.meetingId ? Number(params.meetingId) : 0;
          if (mid > 0) {
            refreshMeetingToken(mid).then((resp) => {
              if (data.reason === 'disconnected') {
                sendCmd('reconnect', {
                  token: resp.token,
                  serverUrl: resp.serverUrl || '',
                  micEnabled: !muted,
                  camEnabled: camOn,
                });
              } else {
                sendCmd('updateToken', { token: resp.token });
              }
            }).catch(() => {});
          }
          return;
        }
        if (data?.type === 'call-connected' && typeof data.startTime === 'number') {
          meetingCtx?.setMeetingStartTimeMs?.(data.startTime);
          setConnectionState('connected');
          return;
        }
        if (data?.type === 'participants-update') {
          const pList = data.participants || [];
          setParticipants(pList);
          // Sync local raise hand state from WebView's authoritative data
          if (pList.length > 0) {
            const localP = pList[0]; // local participant is always first
            if (localP && typeof localP.handRaised === 'boolean') {
              setIsHandRaised(localP.handRaised);
            }
          }
          return;
        }
        if (data?.type === 'raise-hand-result') {
          if (!data.success) {
            setIsHandRaised((prev) => !prev);
          }
          return;
        }
        if (data?.type === 'cmd-error') {
          return;
        }
        if (data?.type === 'screen-share-changed') {
          if (typeof data.active === 'boolean') setScreenSharing(data.active);
          return;
        }
        if (data?.type === 'call-ended') {
          const reason = data?.reason as string | undefined;
          if (reason === 'connect_failed') {
            if (onEndCalledRef.current) return;
            onEndCalledRef.current = true;
            if (isMountedRef.current) onEnd?.();
            return;
          }
          if (reason === 'hangup') {
            if (getTabSwitchGuardRef().current) return;
            if (meetingCtx?.conflictModal) return;
            const sinceHeartbeat = Date.now() - lastHeartbeatRef.current;
            if (sinceHeartbeat > 90000) return;
            if (onEndCalledRef.current) return;
            onEndCalledRef.current = true;
            if (isMountedRef.current) onEnd?.();
            return;
          }
          if (reason === 'disconnected' || reason === 'reconnect_failed') {
            const mid = params?.meetingId ? Number(params.meetingId) : 0;
            if (mid > 0 && !onEndCalledRef.current) {
              refreshMeetingToken(mid).then((resp) => {
                sendCmd('reconnect', {
                  token: resp.token,
                  serverUrl: resp.serverUrl || '',
                  micEnabled: !muted,
                  camEnabled: camOn,
                });
              }).catch(() => {
                if (onEndCalledRef.current) return;
                onEndCalledRef.current = true;
                if (isMountedRef.current) onEnd?.();
              });
            } else {
              if (onEndCalledRef.current) return;
              onEndCalledRef.current = true;
              if (isMountedRef.current) onEnd?.();
            }
          }
        }
      } catch {}
    },
    [onEnd, meetingCtx, params, sendCmd, muted, camOn],
  );

  // Build WebView source
  const roomName = params?.roomName ?? '';
  const token = params?.token ?? '';
  const serverUrl = toWsUrl(params?.serverUrl ?? '');
  const mode = (params?.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video';
  const isMeeting = params?.type === 'meeting';
  const otherName = params?.otherName ?? params?.title ?? '';
  const isGroup = params?.isGroupCall === 'true';
  const ini = otherName.charAt(0).toUpperCase();
  const bg = hashColor(otherName);
  const pCount = participants.length;

  const webViewSource = useMemo(
    () => ({
      html: getHeadlessMeetingHtml(roomName, token, serverUrl, mode, {
        self: i18n.t('im.self'),
        waitingCamera: i18n.t('im.waitingCamera'),
      }),
    }),
    [roomName, token, serverUrl, mode],
  );

  const handleLoadEnd = useCallback(() => {
    if (isMountedRef.current) setLoading(false);
  }, []);

  if (!params) {
    return (
      <View style={styles.root}>
        <Text style={styles.placeholderText}>{t('im.connecting')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root} collapsable={false}>
      {/* Hidden WebView — handles LiveKit connection + video rendering */}
      <View style={styles.webViewContainer}>
        <WebView
          ref={webViewRef}
          key={`hybrid-${roomName}-${params.meetingId ?? params.callId ?? 'call'}`}
          source={webViewSource}
          style={styles.webview}
          onLoadEnd={handleLoadEnd}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          scrollEnabled={false}
          originWhitelist={['*']}
          mixedContentMode="always"
        />
      </View>

      {/* RN Native UI overlay */}
      <View style={[StyleSheet.absoluteFill, styles.overlayContainer]} pointerEvents="box-none">
        {/* Top bar — center: minimize + timer; right: participants */}
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <View style={styles.topBarSpacer} />
          <View style={styles.topBarCenter}>
            {onMinimize && (
              <Pressable onPress={onMinimize} hitSlop={8}>
                <IconIon name="chevron-down" size={22} color="#fff" />
              </Pressable>
            )}
            <View style={[MeetingStyles.qualityDot, { backgroundColor: connectionState === 'connected' ? '#4ade80' : connectionState === 'reconnecting' ? '#facc15' : '#ef4444' }]} />
            <Text style={MeetingStyles.topBarTime}>
              {connectionState === 'connected'
                ? fmtDur(duration)
                : connectionState === 'reconnecting'
                  ? t('im.reconnecting')
                  : t('im.connecting')}
            </Text>
            {pCount > 1 && (
              <Text style={MeetingStyles.topBarSub}>
                {t('im.participantCount', { n: pCount })}
              </Text>
            )}
          </View>
          <View style={styles.topBarSpacer}>
            {isMeeting && (
              <Pressable onPress={() => setShowParticipants(!showParticipants)} hitSlop={8} style={styles.topBarRight}>
                <IconIon name="people" size={20} color="#fff" />
              </Pressable>
            )}
          </View>
        </View>

        {/* Raised hand banner — 仅会议模式 */}
        {isMeeting && raisedHandParticipants.size > 0 && (
          <View style={[MeetingStyles.raisedHandBanner, { top: insets.top + 52 }]}>
            <IconIon name="hand-left-outline" size={16} color="#facc15" />
            <Text style={MeetingStyles.raisedHandBannerText} numberOfLines={1}>
              {Array.from(raisedHandParticipants).join(', ')} {t('im.raisedHandList')}
            </Text>
          </View>
        )}

        {/* Middle spacer — pushes control bar to bottom; audio mode shows avatar here */}
        <View style={styles.middleSpacer} pointerEvents="none">
          {mode === 'audio' && (
            <View style={styles.audioCenterInner}>
              <View style={imCallStyles.ringWrap}>
                <View style={[imCallStyles.avatarLg, { backgroundColor: bg }]}>
                  <Text style={imCallStyles.avatarLgText}>{ini}</Text>
                </View>
              </View>
              <Text style={imCallStyles.calleeName}>{otherName}</Text>
              {connectionState !== 'connected' && (
                <Text style={imCallStyles.subStatus}>{t('im.connecting')}</Text>
              )}
            </View>
          )}
        </View>

        {/* Loading overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.loadingText}>{t('im.connecting')}</Text>
          </View>
        )}

        {/* Control bar — 会议模式显示完整按钮，通话模式只显示基本按钮（无更多菜单） */}
        <View style={[isMeeting ? MeetingStyles.controlBar : imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
          <View style={isMeeting ? MeetingStyles.controlRow : imCallStyles.controlRow}>
            <Ctrl
              icon={muted ? 'mic-off' : 'mic'}
              label={muted ? t('im.unmute') : t('im.mute')}
              active={muted}
              onPress={toggleMic}
            />
            {!isMeeting && (
              <Ctrl
                icon={speakerOn ? 'volume-high' : 'volume-low'}
                label={speakerOn ? t('im.speakerOn') : t('im.speakerOff')}
                active={!speakerOn}
                onPress={toggleSpeaker}
              />
            )}
            {(isMeeting || mode === 'video') && (
              <Ctrl
                icon={camOn ? 'videocam' : 'videocam-off'}
                label={camOn ? t('im.cameraOff') : t('im.cameraOn')}
                active={!camOn}
                onPress={toggleCam}
              />
            )}
            {!isMeeting && mode === 'video' && (
              <Ctrl
                icon="camera-reverse"
                label={t('im.flipCamera')}
                onPress={flipCam}
                disabled={!camOn}
              />
            )}
            {/* 以下按钮仅会议模式显示 */}
            {isMeeting && !isHarmony && (
              <Ctrl
                icon={screenSharing ? 'stop-circle-outline' : 'share-outline'}
                label={t('im.screenShare')}
                active={screenSharing}
                onPress={handleToggleScreenShare}
              />
            )}
            {isMeeting && meetingId > 0 && (
              <Ctrl icon="person-add-outline" label={t('im.invite')} onPress={handleInvite} />
            )}
            {isMeeting && showLayoutToggle && (
              <Ctrl
                icon={layoutMode === 'speaker' ? 'grid-outline' : 'videocam-outline'}
                label={layoutMode === 'speaker' ? t('meeting.galleryView') : t('meeting.speakerView')}
                active={layoutMode === 'gallery'}
                onPress={() => {
                  const next = layoutMode === 'speaker' ? 'gallery' : 'speaker';
                  setLayoutMode(next);
                  sendCmd('setLayout', { mode: next });
                }}
              />
            )}
            {isMeeting && (
              <Ctrl icon="ellipsis-horizontal" label={t('im.more')} onPress={() => setShowMoreMenu(true)} />
            )}
          </View>
          <HangUp onPress={handleHangup} label={t('im.endCall')} />
        </View>
      </View>

      {/* More menu — 仅会议模式 */}
      {isMeeting && (
        <MeetingMoreMenu
        visible={showMoreMenu}
        onClose={() => setShowMoreMenu(false)}
        insets={insets}
        speaker={speakerOn}
        camOn={camOn}
        showSubtitles={showSubtitles}
        showDanmaku={showDanmaku}
        raisedHand={isHandRaised}
        recording={isRecording}
        chatUnreadCount={0}
        isHost={meetingId > 0}
        toggleSpeaker={toggleSpeaker}
        flipCam={flipCam}
        setShowSubtitles={setShowSubtitles}
        openChat={() => setShowChat(true)}
        setShowDanmaku={setShowDanmaku}
        toggleRaiseHand={handleRaiseHand}
        toggleRecording={() => { setShowMoreMenu(false); handleToggleRecording(); }}
        t={t}
      />
      )}

      {/* Participants panel — 仅会议模式 */}
      {isMeeting && showParticipants && (
        <ParticipantsPanel
          participants={remoteParticipants}
          localIdentity={localIdentity}
          pCount={pCount}
          insets={insets}
          meetingId={meetingId}
          isHost={meetingId > 0}
          raisedHandParticipants={raisedHandParticipants}
          t={t}
        />
      )}

      {/* Chat panel */}
      {showChat && (
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setShowChat(false)} />
          <View style={[styles.chatPanel, { paddingBottom: insets.bottom }]}>
            <View style={styles.panelHandle} />
            <Text style={styles.panelTitle}>{t('im.meetingChat')}</Text>
            <FlatList
              data={chatMessages}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <View style={styles.chatMessage}>
                  <Text style={styles.chatSender}>{item.senderName || 'User'}</Text>
                  <Text style={styles.chatText}>{item.content}</Text>
                </View>
              )}
              style={styles.listArea}
            />
            <View style={styles.chatInputRow}>
              <TextInput
                style={styles.chatInput}
                value={chatInput}
                onChangeText={setChatInput}
                placeholder={t('im.typeMessage')}
                placeholderTextColor="rgba(255,255,255,0.4)"
              />
              <Pressable style={styles.chatSendBtn} onPress={handleSendChat}>
                <IconIon name="send" size={20} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Subtitles */}
      {showSubtitles && subtitles.length > 0 && (
        <View style={styles.subtitlesOverlay} pointerEvents="none">
          <View style={styles.subtitlesBox}>
            <Text style={styles.subtitlesText}>{subtitles[subtitles.length - 1]?.text || ''}</Text>
          </View>
        </View>
      )}

      {/* Danmaku */}
      {showDanmaku && (
        <View style={styles.danmakuOverlay} pointerEvents="none">
          {danmakuMessages.slice(-5).map((msg) => (
            <Text key={msg.id} style={styles.danmakuText}>{msg.text}</Text>
          ))}
        </View>
      )}

      {/* Invite sheet — 仅会议模式 */}
      {isMeeting && showInviteSheet && meetingId > 0 && (
        <OnlineInviteSheet
          visible
          meetingId={meetingId}
          meetingTitle={otherName}
          onClose={() => setShowInviteSheet(false)}
          onSuccess={() => setShowInviteSheet(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#111',
  },
  placeholderText: {
    color: '#8b949e',
    fontSize: 14,
    textAlign: 'center',
    marginTop: '50%',
  },
  webViewContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  overlayContainer: {
    flexDirection: 'column',
    zIndex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  topBarCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBarSpacer: {
    flex: 1,
  },
  topBarRight: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  middleSpacer: {
    flex: 1,
  },
  audioCenterInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '40%',
    alignItems: 'center',
    zIndex: 10,
  },
  loadingText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 8,
  },
  modalOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 1000,
  },
  modalBackdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  chatPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 100,
    backgroundColor: '#1e1e1e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
  },
  panelHandle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  listArea: {
    flex: 1,
    marginVertical: 16,
  },
  chatMessage: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
  },
  chatSender: {
    fontSize: 12,
    color: '#4ade80',
    marginBottom: 4,
  },
  chatText: {
    fontSize: 14,
    color: '#fff',
  },
  chatInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 14,
  },
  chatSendBtn: {
    width: 44,
    height: 44,
    backgroundColor: '#4ade80',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitlesOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 200,
    alignItems: 'center',
  },
  subtitlesBox: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    maxWidth: '90%',
  },
  subtitlesText: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
  },
  danmakuOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 100,
    height: 200,
    paddingHorizontal: 16,
  },
  danmakuText: {
    fontSize: 14,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
});
