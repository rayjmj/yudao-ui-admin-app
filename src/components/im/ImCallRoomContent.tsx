import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { getLk } from '@/src/features/im/callUtils';
import { fmtDur, hashColor } from '@/src/features/im/callUtils';
import { ImCallPulseRings } from './ImCallPulseRings';
import { ImCallCtrl, ImCallHangUp } from './ImCallCtrl';
import { ImCallQualityDot } from './ImCallQualityDot';
import { imCallStyles } from './ImCallStyles';

interface ImCallRoomContentProps {
  room: any;
  mode: 'video' | 'audio';
  otherName: string;
  isGroup: boolean;
  callState: string;
  setCallState: (s: any) => void;
  duration: number;
  onEndCall: () => void;
  onMinimize?: () => void;
  insets: { top: number; bottom: number };
}

export function ImCallRoomContent({
  room,
  mode,
  otherName,
  isGroup,
  callState,
  setCallState,
  duration,
  onEndCall,
  onMinimize,
  insets,
}: ImCallRoomContentProps) {
  const { t } = useTranslation();
  const lk = getLk()!;
  const { useTracks, VideoTrack, isTrackReference, Track, RoomEvent, AudioSession } =
    lk;

  const cameraTracks = useTracks([Track.Source.Camera]);
  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState(mode === 'video');
  const [speaker, setSpeaker] = useState(mode === 'video' || isGroup);
  const [pCount, setPCount] = useState(1);
  const facingRef = useRef<'user' | 'environment'>('user');

  useEffect(() => {
    (async () => {
      try {
        const output = mode === 'video' || isGroup ? 'speaker' : 'earpiece';
        await AudioSession.configureAudio({
          android: { preferredOutputList: [output] },
          ios: { defaultOutput: output },
        });
      } catch {
        /* */
      }
    })();
  }, [mode, isGroup, AudioSession]);

  useEffect(() => {
    if (!room) return;
    const upd = () => setPCount(room.numParticipants + 1);
    upd();
    room.on(RoomEvent.ParticipantConnected, upd);
    room.on(RoomEvent.ParticipantDisconnected, upd);
    return () => {
      room.off(RoomEvent.ParticipantConnected, upd);
      room.off(RoomEvent.ParticipantDisconnected, upd);
    };
  }, [room, RoomEvent]);

  useEffect(() => {
    if (!room || isGroup) return;
    const onLeft = () => {
      if (room.remoteParticipants.size === 0 && callState === 'active') {
        onEndCall();
      }
    };
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    return () => {
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
    };
  }, [room, isGroup, callState, onEndCall, RoomEvent]);

  useEffect(() => {
    if (room && pCount > 1 && callState === 'connecting') setCallState('active');
  }, [pCount, room, callState, setCallState]);

  const toggleMic = useCallback(async () => {
    if (!room?.localParticipant) return;
    const next = !muted;
    try {
      await room.localParticipant.setMicrophoneEnabled(!next);
    } catch {
      /* */
    }
    setMuted(next);
  }, [room, muted]);

  const toggleCam = useCallback(async () => {
    if (mode !== 'video' || !room?.localParticipant) return;
    const next = !camOn;
    try {
      await room.localParticipant.setCameraEnabled(next);
    } catch {
      /* */
    }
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
        const outputs: any[] =
          typeof AudioSession.getAudioOutputs === 'function'
            ? await AudioSession.getAudioOutputs()
            : [];
        const match = outputs.find((o: any) => {
          const name = (o.name || o.type || '').toLowerCase();
          return next
            ? name.includes('speaker') || o.type === 'speaker'
            : name.includes('earpiece') ||
                name.includes('phone') ||
                o.type === 'earpiece';
        });
        if (match) {
          await AudioSession.selectAudioOutput(
            match.deviceId ?? match.portName ?? match
          );
        }
      }
    } catch {
      /* */
    }
  }, [speaker, AudioSession]);

  const flipCam = useCallback(async () => {
    if (mode !== 'video' || !room?.localParticipant) return;
    try {
      const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      const track = pub?.track;
      if (!track) return;
      if (typeof track.switchCamera === 'function') {
        await track.switchCamera();
        facingRef.current =
          facingRef.current === 'user' ? 'environment' : 'user';
      } else if (typeof track.restartTrack === 'function') {
        const next = facingRef.current === 'user' ? 'environment' : 'user';
        facingRef.current = next;
        await track.restartTrack({ facingMode: next });
      }
    } catch {
      /* */
    }
  }, [room, mode, Track]);

  const localId = room?.localParticipant?.identity;
  const remoteCams = cameraTracks.filter(
    (tr: unknown) =>
      isTrackReference(tr) && localId && (tr as any).participant.identity !== localId
  );
  const localCam = cameraTracks.find(
    (tr: unknown) =>
      isTrackReference(tr) && localId && (tr as any).participant.identity === localId
  );
  const ini = otherName.charAt(0).toUpperCase();
  const bg = hashColor(otherName);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[imCallStyles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={imCallStyles.topBarRow}>
          {onMinimize && (
            <Pressable onPress={onMinimize} hitSlop={8}>
              <IconIon name="chevron-down" size={22} color="#fff" />
            </Pressable>
          )}
          <ImCallQualityDot room={room} />
          <Text style={imCallStyles.topBarTime}>
            {callState === 'active' ? fmtDur(duration) : t('im.connecting')}
          </Text>
        </View>
        {isGroup && callState === 'active' && (
          <Text style={imCallStyles.topBarSub}>
            {t('im.participantCount', { n: pCount })}
          </Text>
        )}
      </View>

      {mode === 'video' ? (
        <>
          <View style={imCallStyles.remoteArea}>
            {remoteCams.length > 0 && isTrackReference(remoteCams[0]) ? (
              <VideoTrack
                trackRef={remoteCams[0]}
                style={imCallStyles.remoteVideo}
                objectFit="cover"
                iosPIP={{ enabled: true }}
              />
            ) : (
              <View style={imCallStyles.audioCenter}>
                <View style={[imCallStyles.avatarLg, { backgroundColor: bg }]}>
                  <Text style={imCallStyles.avatarLgText}>{ini}</Text>
                </View>
                <Text style={imCallStyles.calleeName}>{otherName}</Text>
              </View>
            )}
          </View>
          {localCam && isTrackReference(localCam) && (
            <View style={[imCallStyles.pip, { top: insets.top + 60 }]}>
              <VideoTrack
                trackRef={localCam}
                style={imCallStyles.pipVideo}
                objectFit="cover"
              />
            </View>
          )}
        </>
      ) : (
        <View style={imCallStyles.audioCenter}>
          <View style={imCallStyles.ringWrap}>
            {callState !== 'active' && <ImCallPulseRings />}
            <View style={[imCallStyles.avatarLg, { backgroundColor: bg }]}>
              <Text style={imCallStyles.avatarLgText}>{ini}</Text>
            </View>
          </View>
          <Text style={imCallStyles.calleeName}>{otherName}</Text>
          {callState === 'active' && (
            <Text style={imCallStyles.duration}>{fmtDur(duration)}</Text>
          )}
          {callState === 'connecting' && (
            <Text style={imCallStyles.subStatus}>{t('im.connecting')}</Text>
          )}
        </View>
      )}

      <View style={[imCallStyles.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <View style={imCallStyles.controlRow}>
          <ImCallCtrl
            icon={muted ? 'mic-off' : 'mic'}
            label={muted ? t('im.unmute') : t('im.mute')}
            active={muted}
            onPress={toggleMic}
          />
          <ImCallCtrl
            icon={speaker ? 'volume-high' : 'volume-low'}
            label={speaker ? t('im.speakerOn') : t('im.speakerOff')}
            active={speaker}
            onPress={toggleSpeaker}
          />
          {mode === 'video' && (
            <ImCallCtrl
              icon={camOn ? 'videocam' : 'videocam-off'}
              label={camOn ? t('im.cameraOff') : t('im.cameraOn')}
              active={!camOn}
              onPress={toggleCam}
            />
          )}
          {mode === 'video' && (
            <ImCallCtrl
              icon="camera-reverse"
              label={t('im.flipCamera')}
              onPress={flipCam}
            />
          )}
        </View>
        <ImCallHangUp onPress={onEndCall} label={t('im.endCall')} />
      </View>
    </View>
  );
}
