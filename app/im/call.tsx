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
import React from 'react';
import { View, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useImCallScreen } from '@/src/hooks/im/useImCallScreen';
import { IS_HARMONY } from '@/src/features/im/callConstants';
import { imCallStyles } from '@/src/components/im/ImCallStyles';
import { ImCallRoomContent } from '@/src/components/im/ImCallRoomContent';
import {
  ImCallHarmonyPlaceholder,
  ImCallErrorView,
  ImCallConnectingView,
  ImCallConnectingOverlay,
  ImCallReconnectingOverlay,
} from '@/src/components/im/ImCallOverlays';

export default function ImCallScreen() {
  const insets = useSafeAreaInsets();
  const {
    token,
    serverUrl,
    mode,
    otherName,
    isGroup,
    callState,
    setCallState,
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
    onMinimize,
    lk,
    ini,
    bg,
  } = useImCallScreen();

  if (IS_HARMONY) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <ImCallHarmonyPlaceholder insets={insets} onEndCall={() => handleEndCall(true)} />
      </>
    );
  }

  if (err) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <ImCallErrorView
          insets={insets}
          err={err}
          onRetry={() => setErr(null)}
          onEndCall={() => handleEndCall(true)}
        />
      </>
    );
  }

  if (!audioReady || !lk) {
    return (
      <>
        <StatusBar barStyle="light-content" />
        <ImCallConnectingView insets={insets} />
      </>
    );
  }

  const { LiveKitRoom } = lk;

  return (
    <View style={imCallStyles.root}>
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
          <ImCallRoomContent
            room={roomRef.current}
            mode={mode}
            otherName={otherName}
            isGroup={isGroup}
            callState={callState}
            setCallState={setCallState}
            duration={duration}
            onEndCall={() => handleEndCall(true)}
            onMinimize={onMinimize}
            insets={insets}
          />
        ) : null}
      </LiveKitRoom>

      {!roomReady && !err && !isReconnecting && (
        <ImCallConnectingOverlay
          insets={insets}
          otherName={otherName}
          rejectReasonText={rejectReasonText}
          onEndCall={() => handleEndCall(true)}
          ini={ini}
          bg={bg}
        />
      )}
      {isReconnecting && (
        <ImCallReconnectingOverlay
          insets={insets}
          otherName={otherName}
          onEndCall={() => handleEndCall(true)}
        />
      )}
    </View>
  );
}
