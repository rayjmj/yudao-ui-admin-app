/**
 * IM 聊天室语音录制与播放 Hook - 重构版
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { uploadFile } from '@/src/services/im/rocketChat';
import { recognizeSpeechByUrl } from '@/src/services/speech';
import { getVoiceDurations, saveVoiceDurations } from '@/src/utils/imVoiceDurations';
import type { RcMessage } from '@/src/services/im/rocketChat';
import { useVoicePlayer } from './useVoicePlayer';

// 为兼容部分开发环境缺少 expo-audio 类型声明，这里使用 require + any 方式引入
// eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
const expoAudio: any = require('expo-audio');

const {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
} = expoAudio;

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
  /** 停止播放 */
  stopAudio: () => void;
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
  // ============================================================================
  // 录音相关
  // ============================================================================
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);
  const [isRecording, setIsRecording] = useState(false);
  const isRecordingRef = useRef(false);
  const recordDurationSec = Math.round((recorderState.durationMillis || 0) / 1000);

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

  // ============================================================================
  // 播放相关 - 使用新的 useVoicePlayer Hook
  // ============================================================================
  const { playVoice, stopVoice, playingUrl, isPlaying, playFrame } = useVoicePlayer({ getRcFileUrl });

  const [voiceDurationMap, setVoiceDurationMap] = useState<Record<string, number>>({});
  const [voiceTranscriptionMap, setVoiceTranscriptionMap] = useState<Record<string, string | 'loading'>>({});

  useEffect(() => {
    getVoiceDurations().then(setVoiceDurationMap);
  }, []);

  // 播放语音
  const playAudio = useCallback(
    async (url: string, msgId?: string) => {
      if (!msgId) return;
      await playVoice(url, msgId);
    },
    [playVoice]
  );

  // 停止播放
  const stopAudio = useCallback(() => {
    stopVoice();
  }, [stopVoice]);

  return {
    audioRecorder,
    recorderState,
    isRecording,
    recordDurationSec,
    handleVoicePressIn,
    handleVoicePressOut,
    playAudio,
    stopAudio,
    playingUrl,
    voicePlayFrame: isPlaying ? playFrame : 0,
    voiceDurationMap,
    voiceTranscriptionMap,
    setVoiceDurationMap,
    setVoiceTranscriptionMap,
  };
}
