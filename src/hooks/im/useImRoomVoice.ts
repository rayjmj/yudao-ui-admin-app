/**
 * IM 聊天室语音录制与播放 Hook
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  createAudioPlayer,
} from 'expo-audio';
import { uploadFile } from '@/src/services/im/rocketChat';
import { recognizeSpeechByUrl } from '@/src/services/speech';
import { getVoiceDurations, saveVoiceDurations } from '@/src/utils/imVoiceDurations';
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface UseImRoomVoiceParams {
  ensureRoomId: () => Promise<string | null>;
  appendUploaded: (msg: RcMessage | null, rid?: string) => void;
  getRcFileUrl: (path?: string) => string;
  t: (key: string) => string;
  onUploadProgress?: (loaded: number, total: number) => void;
  onSendingChange?: (sending: boolean) => void;
}

export interface UseImRoomVoiceResult {
  /** 录音器实例 */
  audioRecorder: ReturnType<typeof useAudioRecorder>;
  /** 录音状态（含 durationMillis） */
  recorderState: ReturnType<typeof useAudioRecorderState>;
  /** 是否正在录音 */
  isRecording: boolean;
  /** 录音秒数 */
  recordDurationSec: number;
  /** 按下开始录音 */
  handleVoicePressIn: () => Promise<void>;
  /** 松开结束录音并发送 */
  handleVoicePressOut: () => Promise<void>;
  /** 播放语音 */
  playAudio: (url: string, msgId?: string) => Promise<void>;
  /** 当前播放的 URL */
  playingUrl: string | null;
  /** 播放时竖杠动画帧 0/1/2 */
  voicePlayFrame: number;
  /** 语音时长缓存 msgId -> 秒 */
  voiceDurationMap: Record<string, number>;
  /** 语音转文字缓存 msgId -> 文本或 'loading' */
  voiceTranscriptionMap: Record<string, string | 'loading'>;
  setVoiceDurationMap: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setVoiceTranscriptionMap: React.Dispatch<React.SetStateAction<Record<string, string | 'loading'>>>;
}

export function useImRoomVoice({
  ensureRoomId,
  appendUploaded,
  getRcFileUrl,
  t,
  onUploadProgress,
  onSendingChange,
}: UseImRoomVoiceParams): UseImRoomVoiceResult {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);
  const [isRecording, setIsRecording] = useState(false);
  const isRecordingRef = useRef(false);
  const recordDurationSec = Math.round((recorderState.durationMillis || 0) / 1000);

  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const playStopTimersRef = useRef<{ interval?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout> }>({});
  const [voicePlayFrame, setVoicePlayFrame] = useState(0);
  const [voiceDurationMap, setVoiceDurationMap] = useState<Record<string, number>>({});
  const [voiceTranscriptionMap, setVoiceTranscriptionMap] = useState<Record<string, string | 'loading'>>({});

  useEffect(() => {
    getVoiceDurations().then(setVoiceDurationMap);
  }, []);

  useEffect(() => {
    if (!playingUrl) {
      setVoicePlayFrame(0);
      return;
    }
    const interval = setInterval(() => {
      setVoicePlayFrame((prev) => (prev + 1) % 3);
    }, 320);
    return () => clearInterval(interval);
  }, [playingUrl]);

  const stopPlayback = useCallback((player: ReturnType<typeof createAudioPlayer> | null) => {
    const timers = playStopTimersRef.current;
    if (timers.interval) clearInterval(timers.interval);
    if (timers.timeout) clearTimeout(timers.timeout);
    playStopTimersRef.current = {};
    setPlayingUrl(null);
    if (player) {
      try {
        player.remove();
      } catch {
        /* ignore */
      }
    }
    playerRef.current = null;
  }, []);

  const handleVoicePressIn = useCallback(async () => {
    isRecordingRef.current = true;
    setIsRecording(true);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!isRecordingRef.current) return;
      await audioRecorder.prepareToRecordAsync();
      if (!isRecordingRef.current) return;
      audioRecorder.record();
    } catch {
      isRecordingRef.current = false;
      setIsRecording(false);
    }
  }, [audioRecorder]);

  const handleVoicePressOut = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);
    const rid = await ensureRoomId();
    if (!rid) {
      Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
      return;
    }
    onSendingChange?.(true);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) return;
      const dur = Math.round((recorderState.durationMillis || 0) / 1000);
      if (dur < 1) {
        Alert.alert(t('common.tip'), t('im.recordTooShort'));
        return;
      }
      if (dur > 60) {
        Alert.alert(t('common.tip'), t('im.voiceMax60'));
        return;
      }
      const msg = await uploadFile(rid, uri, `voice_${Date.now()}.m4a`, 'audio/mp4', `${dur}"`, onUploadProgress);
      if (msg?._id) {
        setVoiceDurationMap((prev) => {
          const next = { ...prev, [msg._id]: dur };
          saveVoiceDurations(next).catch(() => {});
          return next;
        });
      }
      appendUploaded(msg, rid);
    } catch {
      Alert.alert(t('common.tip'), t('im.voiceSendFailed'));
    } finally {
      onSendingChange?.(false);
    }
  }, [audioRecorder, recorderState.durationMillis, ensureRoomId, appendUploaded, t, onUploadProgress, onSendingChange]);

  const playAudio = useCallback(
    async (url: string, msgId?: string) => {
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const fullUrl = getRcFileUrl(url);
        if (playerRef.current) {
          const prev = playerRef.current;
          playerRef.current = null;
          try {
            prev.remove();
          } catch {
            /* ignore */
          }
        }
        const timers = playStopTimersRef.current;
        if (timers.interval) clearInterval(timers.interval);
        if (timers.timeout) clearTimeout(timers.timeout);
        playStopTimersRef.current = {};

        setPlayingUrl(fullUrl);
        const player = createAudioPlayer(fullUrl);
        playerRef.current = player;
        player.play();

        if (msgId) {
          const trySetDuration = setInterval(() => {
            const d =
              (player as { duration?: number }).duration ??
              (player as { currentStatus?: { duration?: number } }).currentStatus?.duration ??
              0;
            if (d > 0) {
              const sec = Math.round(d);
              setVoiceDurationMap((prev) => {
                const next = { ...prev, [msgId]: sec };
                saveVoiceDurations(next).catch(() => {});
                return next;
              });
              clearInterval(trySetDuration);
            }
          }, 300);
          setTimeout(() => clearInterval(trySetDuration), 8000);
        }

        const iv = setInterval(() => {
          const current = player.currentTime ?? 0;
          const duration =
            (player as { duration?: number }).duration ??
            (player as { currentStatus?: { duration?: number } }).currentStatus?.duration ??
            0;
          const ended =
            (!player.playing && current > 0) || (duration > 0 && current >= Math.max(0, duration - 0.2));
          if (ended) {
            stopPlayback(player);
          }
        }, 150);

        const maxMs = 62000;
        const timeout = setTimeout(() => {
          stopPlayback(player);
        }, maxMs);
        playStopTimersRef.current = { interval: iv, timeout };

        const eventName = 'playbackStatusUpdate';
        const addListener = (player as { addListener?: (e: string, cb: (s: { didJustFinish?: boolean; playing?: boolean; currentTime?: number }) => void) => { remove: () => void } }).addListener;
        if (typeof addListener === 'function') {
          const sub = addListener.call(player, eventName, (status: { didJustFinish?: boolean; playing?: boolean; currentTime?: number }) => {
            if (status.didJustFinish === true || (Number(status.currentTime) > 0 && status.playing === false)) {
              sub.remove();
              stopPlayback(player);
            }
          });
        }
      } catch {
        setPlayingUrl(null);
      }
    },
    [getRcFileUrl, stopPlayback]
  );

  useEffect(() => {
    return () => {
      playerRef.current?.remove();
    };
  }, []);

  return {
    audioRecorder,
    recorderState,
    isRecording,
    recordDurationSec,
    handleVoicePressIn,
    handleVoicePressOut,
    playAudio,
    playingUrl,
    voicePlayFrame,
    voiceDurationMap,
    voiceTranscriptionMap,
    setVoiceDurationMap,
    setVoiceTranscriptionMap,
  };
}
