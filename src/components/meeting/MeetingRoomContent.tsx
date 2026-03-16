/**
 * Meeting room content — rendered inside LiveKitRoom once connected
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import { View, Text, Pressable, StyleSheet, FlatList, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { IconIon } from '@/src/platform/IconIon';
import { saveToMyCloud } from '@/src/platform/meetingChatFile';
import {
  useMeetingVideoGrid,
  useMeetingMedia,
  useMeetingParticipants,
  useMeetingChat,
  useMeetingRecording,
  useMeetingTranscriptions,
} from '@/src/hooks/meeting';
import { fmtDur } from '@/src/features/meeting/roomUtils';
import { RecordingBadge } from './RecordingBadge';
import { SubtitleBar } from './SubtitleBar';
import { DanmakuBar } from './DanmakuBar';
import { ParticipantsPanel } from './ParticipantsPanel';
import { MeetingVideoGrid } from './MeetingVideoGrid';
import { MeetingChatModal } from './MeetingChatModal';
import { MeetingMoreMenu } from './MeetingMoreMenu';
import { OnlineInviteSheet } from './OnlineInviteSheet';
import { MeetingStyles } from './MeetingStyles';
import { Ctrl, QualityDot } from './MeetingControlBar';
import { HangUp } from './MeetingOverlays';

interface MeetingRoomContentProps {
  room: any;
  title: string;
  duration: number;
  onEndMeeting: () => void;
  onMinimize?: () => void;
  insets: { top: number; bottom: number };
  meetingId: number;
  isHost: boolean;
  hostIdentity: string | null;
}

export function MeetingRoomContent({
  room,
  title,
  duration,
  onEndMeeting,
  onMinimize,
  insets,
  meetingId,
  isHost,
  hostIdentity,
}: MeetingRoomContentProps) {
  const { t } = useTranslation();
  const chatListRef = useRef<FlatList>(null);

  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [inviteSuccessSnack, setInviteSuccessSnack] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showDanmaku, setShowDanmaku] = useState(false);

  const applyRef = useRef<(() => void) | null>(null);

  const handleRaiseHandError = useCallback(
    (e: Error) => {
      const msg = getErrorMessage(e) ?? t('common.failed');
      const hint = /permission|metadata|unauthorized/i.test(String(msg)) ? '\n' + t('im.raiseHandHint') : '';
      Alert.alert('', t('im.raiseHand') + ': ' + msg + hint);
    },
    [t]
  );

  const participants = useMeetingParticipants(room, applyRef, handleRaiseHandError);
  const videoGrid = useMeetingVideoGrid(room, hostIdentity, pinnedIdentity, setPinnedIdentity, participants.raisedHandParticipants, applyRef);
  const media = useMeetingMedia(room);
  const chat = useMeetingChat(meetingId);
  const { recording, toggleRecording } = useMeetingRecording(meetingId, isHost);
  const { transcriptions } = useMeetingTranscriptions(meetingId);

  useEffect(() => {
    if (showChatModal) chat.markChatAsRead();
  }, [showChatModal, chat.markChatAsRead]);

  const sendChat = useCallback(async () => {
    try {
      await chat.sendChat();
    } catch {
      Alert.alert(t('common.tip'), t('common.failed'));
    }
  }, [chat, t]);

  const handlePickImage = useCallback(async () => {
    try {
      await chat.handlePickImage(t);
    } catch (e: unknown) {
      Alert.alert(t('common.tip'), getErrorMessage(e) ?? t('common.failed'));
    }
  }, [chat, t]);

  const handlePickFile = useCallback(async () => {
    try {
      await chat.handlePickFile(t);
    } catch (e: unknown) {
      Alert.alert(t('common.tip'), getErrorMessage(e) ?? t('common.failed'));
    }
  }, [chat, t]);

  const handleSaveToMyCloud = useCallback(
    async (url: string, fileName: string) => {
      if (!url || chat.chatFileSaving) return;
      chat.setChatFileSaving(fileName);
      try {
        const result = await saveToMyCloud(url, fileName);
        if (result.ok) {
          Alert.alert(t('common.tip'), t('meeting.chat.savedToMyCloud'));
        } else {
          Alert.alert(t('common.tip'), result.error);
        }
      } finally {
        chat.setChatFileSaving(null);
      }
    },
    [chat, t]
  );

  const handleRecording = useCallback(async () => {
    try {
      await toggleRecording();
    } catch (e: unknown) {
      Alert.alert(t('common.tip'), getErrorMessage(e) ?? t('common.failed'));
    }
  }, [toggleRecording, t]);

  const handleToggleScreenShare = useCallback(async () => {
    try {
      await media.toggleScreenShare();
    } catch (e: unknown) {
      if (Platform.OS === 'ios') {
        Alert.alert(t('im.screenShare'), 'iOS screen sharing requires Broadcast Extension configuration.');
      }
    }
  }, [media, t]);

  const handleInvite = useCallback(() => {
    if (!meetingId || meetingId <= 0) return;
    setShowInviteSheet(true);
  }, [meetingId]);

  const handleInviteSuccess = useCallback(() => {
    setShowInviteSheet(false);
    setInviteSuccessSnack(true);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill}>
      {recording && <RecordingBadge />}

      <View style={[MeetingStyles.topBar, { paddingTop: insets.top + 8 }]}>
        <Text style={MeetingStyles.titleText} numberOfLines={1}>{title}</Text>
        <View style={MeetingStyles.topBarRight}>
          {onMinimize && (
            <Pressable onPress={onMinimize} hitSlop={8}>
              <IconIon name="chevron-down" size={22} color="#fff" />
            </Pressable>
          )}
          <QualityDot room={room} />
          <Text style={MeetingStyles.topBarTime}>{fmtDur(duration)}</Text>
          <Text style={MeetingStyles.topBarSub}>{t('im.participantCount', { n: participants.pCount })}</Text>
          <Pressable onPress={() => setShowParticipants(!showParticipants)} hitSlop={8}>
            <IconIon name="people" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      {participants.raisedHandParticipants.size > 0 && (
        <View style={[MeetingStyles.raisedHandBanner, { top: insets.top + 52 }]}>
          <IconIon name="hand-left-outline" size={16} color="#facc15" />
          <Text style={MeetingStyles.raisedHandBannerText} numberOfLines={1}>
            {Array.from(participants.raisedHandParticipants).join(', ')} {t('im.raisedHandList')}
          </Text>
        </View>
      )}

      <MeetingVideoGrid
        displayTracks={videoGrid.displayTracks}
        mainTrack={videoGrid.mainTrack}
        thumbnailTracks={videoGrid.thumbnailTracks}
        layoutMode={videoGrid.layoutMode}
        setPinnedIdentity={videoGrid.setPinnedIdentity}
        pinnedIdentity={videoGrid.pinnedIdentity}
        raisedHandParticipants={participants.raisedHandParticipants}
        gridCols={videoGrid.gridCols}
        tileSize={videoGrid.tileSize}
        isTrackReference={videoGrid.isTrackReference}
        VideoTrack={videoGrid.VideoTrack}
        Track={videoGrid.Track}
        pCount={participants.pCount}
        t={t}
      />

      {showParticipants && (
        <ParticipantsPanel
          participants={participants.participants}
          localIdentity={participants.localIdentity}
          pCount={participants.pCount}
          insets={insets}
          meetingId={meetingId}
          isHost={isHost}
          raisedHandParticipants={participants.raisedHandParticipants}
          t={t}
        />
      )}

      {showDanmaku && chat.danmakuVisible && chat.lastShownDanmaku && (
        <DanmakuBar message={chat.lastShownDanmaku} bottom={insets.bottom + 220} />
      )}

      {showSubtitles && transcriptions.length > 0 && (
        <SubtitleBar transcriptions={transcriptions} bottom={insets.bottom + 100} />
      )}

      <View style={[MeetingStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <View style={MeetingStyles.controlRow}>
          <Ctrl icon={media.muted ? 'mic-off' : 'mic'} label={media.muted ? t('im.unmute') : t('im.mute')} active={media.muted} onPress={media.toggleMic} />
          <Ctrl icon={media.camOn ? 'videocam' : 'videocam-off'} label={media.camOn ? t('im.cameraOff') : t('im.cameraOn')} active={!media.camOn} onPress={media.toggleCam} />
          <Ctrl icon={media.screenSharing ? 'stop-circle-outline' : 'share-outline'} label={t('im.screenShare')} active={media.screenSharing} onPress={handleToggleScreenShare} />
          <Ctrl icon="person-add-outline" label={t('im.invite')} onPress={handleInvite} />
          {videoGrid.showLayoutToggle && (
            <Ctrl
              icon={videoGrid.layoutMode === 'speaker' ? 'grid-outline' : 'videocam-outline'}
              label={videoGrid.layoutMode === 'speaker' ? t('meeting.galleryView') : t('meeting.speakerView')}
              active={videoGrid.layoutMode === 'gallery'}
              onPress={() => videoGrid.setLayoutMode((m) => (m === 'speaker' ? 'gallery' : 'speaker'))}
            />
          )}
          <Ctrl icon="ellipsis-horizontal" label={t('im.more')} onPress={() => setShowMoreMenu(true)} badge={!showChatModal ? chat.chatUnreadCount : 0} />
        </View>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>

      <MeetingMoreMenu
        visible={showMoreMenu}
        onClose={() => setShowMoreMenu(false)}
        insets={insets}
        speaker={media.speaker}
        camOn={media.camOn}
        showSubtitles={showSubtitles}
        showDanmaku={showDanmaku}
        raisedHand={participants.raisedHand}
        recording={recording}
        chatUnreadCount={chat.chatUnreadCount}
        isHost={isHost}
        toggleSpeaker={media.toggleSpeaker}
        flipCam={media.flipCam}
        setShowSubtitles={setShowSubtitles}
        openChat={() => setShowChatModal(true)}
        setShowDanmaku={setShowDanmaku}
        toggleRaiseHand={participants.toggleRaiseHand}
        toggleRecording={handleRecording}
        t={t}
      />

      <MeetingChatModal
        visible={showChatModal}
        onClose={() => setShowChatModal(false)}
        chatMessages={chat.chatMessages}
        chatInput={chat.chatInput}
        setChatInput={chat.setChatInput}
        chatSending={chat.chatSending}
        uploadProgress={chat.uploadProgress}
        showEmojiPanel={chat.showEmojiPanel}
        setShowEmojiPanel={chat.setShowEmojiPanel}
        chatFileSaving={chat.chatFileSaving}
        insets={insets}
        sendChat={sendChat}
        onEmojiPress={chat.onEmojiPress}
        handlePickImage={handlePickImage}
        handlePickFile={handlePickFile}
        handleSaveToMyCloud={handleSaveToMyCloud}
        chatListRef={chatListRef}
        t={t}
      />

      {showInviteSheet && (
        <OnlineInviteSheet
          visible
          meetingId={meetingId}
          meetingTitle={title}
          onClose={() => setShowInviteSheet(false)}
          onSuccess={handleInviteSuccess}
        />
      )}

      <Snackbar
        visible={inviteSuccessSnack}
        onDismiss={() => setInviteSuccessSnack(false)}
        duration={2000}
      >
        {t('im.inviteSuccess')}
      </Snackbar>
    </View>
  );
}
