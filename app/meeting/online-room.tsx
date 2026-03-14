/**
 * Online Meeting Room — 商业级 LiveKit 多人视频会议
 * 功能: 静音、扬声器、摄像头、屏幕共享、举手、录制、会议计时、参与者列表、聊天、弹幕、字幕
 * HarmonyOS 降级
 */
import React from 'react';
import { View, StatusBar } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMeetingParamsOverride } from '@/src/contexts/MeetingParamsOverrideContext';
import { getMeetingToken } from '@/src/services/meeting/online';
import { toWsUrl, isHarmony } from '@/src/features/meeting/roomUtils';
import { preloadInviteData } from '@/src/features/meeting/onlineInviteUtils';
import { useScreenAwake, useMeetingRoom } from '@/src/hooks/meeting';
import {
  MeetingRoomContent,
  HarmonyPlaceholder,
  ErrorPlaceholder,
  LoadingPlaceholder,
  ConnectingOverlay,
  ReconnectingOverlay,
  ErrorOverlay,
} from '@/src/components/meeting';

export default function OnlineMeetingRoomScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const override = useMeetingParamsOverride();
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

  useScreenAwake();

  React.useEffect(() => {
    if (meetingId > 0) preloadInviteData();
  }, [meetingId]);

  const room = useMeetingRoom({ meetingId, token, serverUrl });
  const {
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
  } = room;

  if (isHarmony) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <HarmonyPlaceholder insets={insets} onEndMeeting={handleEndMeeting} t={t} />
      </>
    );
  }

  if (err && !audioReady) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <ErrorPlaceholder insets={insets} onEndMeeting={handleEndMeeting} t={t} err={err} onRetry={() => setErr(null)} />
      </>
    );
  }

  if (!audioReady || !lk) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <LoadingPlaceholder insets={insets} t={t} />
      </>
    );
  }

  const { LiveKitRoom } = lk;

  return (
    <View style={{ flex: 1, backgroundColor: '#111' }}>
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
          <MeetingRoomContent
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

      {!roomReady && !err && !isReconnecting && (
        <ConnectingOverlay insets={insets} onEndMeeting={handleEndMeeting} t={t} title={title} />
      )}

      {isReconnecting && (
        <ReconnectingOverlay insets={insets} onEndMeeting={handleEndMeeting} t={t} title={title} />
      )}

      {err && audioReady && !isReconnecting && (
        <ErrorOverlay
          insets={insets}
          onEndMeeting={handleEndMeeting}
          err={err}
          onRetry={async () => {
            setErr(null);
            try {
              const newToken = meetingId > 0 ? (await getMeetingToken(meetingId)).token : token;
              await roomRef.current?.connect(serverUrl, newToken);
            } catch (e) {
              setErr((e as Error)?.message ?? t('im.callFailed'));
            }
          }}
          t={t}
        />
      )}
    </View>
  );
}
