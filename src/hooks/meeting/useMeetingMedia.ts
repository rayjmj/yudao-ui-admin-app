/**
 * Meeting media controls: mic, cam, speaker, screen share, flip camera
 */
import { useCallback, useEffect, useRef, useState } from 'react';

let _lk: { Track: any; AudioSession: any; RoomEvent: any } | null = null;
let _lkErr = false;

function getLk() {
  if (_lk) return _lk;
  if (_lkErr) return null;
  try {
    const lk = require('livekit-client');
    const rn = require('@livekit/react-native');
    _lk = { Track: lk.Track, AudioSession: rn.AudioSession, RoomEvent: lk.RoomEvent };
    return _lk;
  } catch {
    _lkErr = true;
    return null;
  }
}

export function useMeetingMedia(room: any) {
  const lk = getLk();
  const { Track, AudioSession, RoomEvent } = lk ?? {};
  const facingRef = useRef<'user' | 'environment'>('user');

  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [speaker, setSpeaker] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);

  useEffect(() => {
    if (!AudioSession) return;
    (async () => {
      try {
        await AudioSession.configureAudio({
          android: { preferredOutputList: ['speaker'] },
          ios: { defaultOutput: 'speaker' },
        });
      } catch {
        /* */
      }
    })();
  }, [AudioSession]);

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
    if (!room?.localParticipant) return;
    const next = !camOn;
    try {
      await room.localParticipant.setCameraEnabled(next);
    } catch {
      /* */
    }
    setCamOn(next);
  }, [room, camOn]);

  const toggleSpeaker = useCallback(async () => {
    const next = !speaker;
    setSpeaker(next);
    try {
      const target = next ? 'speaker' : 'earpiece';
      await AudioSession?.configureAudio({
        android: { preferredOutputList: [target] },
        ios: { defaultOutput: target },
      });
      if (typeof AudioSession?.selectAudioOutput === 'function') {
        const outputs: any[] =
          typeof AudioSession.getAudioOutputs === 'function'
            ? await AudioSession.getAudioOutputs()
            : [];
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
    } catch {
      /* */
    }
  }, [speaker, AudioSession]);

  const flipCam = useCallback(async () => {
    if (!room?.localParticipant || !Track) return;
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
    } catch {
      /* */
    }
  }, [room, Track]);

  useEffect(() => {
    if (!room?.localParticipant || !RoomEvent) return;
    const sync = () => {
      const enabled = !!room.localParticipant?.isScreenShareEnabled;
      setScreenSharing(enabled);
    };
    sync();
    room.on(RoomEvent.LocalTrackPublished, sync);
    room.on(RoomEvent.LocalTrackUnpublished, sync);
    return () => {
      room.off(RoomEvent.LocalTrackPublished, sync);
      room.off(RoomEvent.LocalTrackUnpublished, sync);
    };
  }, [room, RoomEvent]);

  const toggleScreenShare = useCallback(async () => {
    if (!room?.localParticipant) return;
    try {
      const isSharing = !!room.localParticipant.isScreenShareEnabled;
      await room.localParticipant.setScreenShareEnabled(!isSharing);
      setScreenSharing(!isSharing);
    } catch {
      /* screen share may fail on simulator or without Broadcast Extension on iOS */
    }
  }, [room]);

  return {
    muted,
    camOn,
    speaker,
    screenSharing,
    toggleMic,
    toggleCam,
    toggleSpeaker,
    flipCam,
    toggleScreenShare,
  };
}
