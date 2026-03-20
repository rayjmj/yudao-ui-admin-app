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
  /** native 已调用 record()，蒙层可开始走秒（prepare 阶段不展示 recorderState，避免其仍为上一条的 durationMillis） */
  const [recordingArmed, setRecordingArmed] = useState(false);
  /** 蒙层秒数：用本机时间推进，不读 durationMillis（鸿蒙/expo 轮询常滞后，armed 后仍会闪旧数字） */
  const [recordUiSec, setRecordUiSec] = useState(0);
  const isRecordingRef = useRef(false);
  const recordDurationSec = isRecording && recordingArmed ? recordUiSec : 0;

  useEffect(() => {
    if (!isRecording || !recordingArmed) {
      return;
    }
    const t0 = Date.now();
    setRecordUiSec(0);
    const tick = () => {
      setRecordUiSec(Math.min(60, Math.floor((Date.now() - t0) / 1000)));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [isRecording, recordingArmed]);

  const handleVoicePressIn = useCallback(async () => {
    isRecordingRef.current = true;
    setIsRecording(true);
    setRecordingArmed(false);
    setRecordUiSec(0);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!isRecordingRef.current) return;
      await audioRecorder.prepareToRecordAsync();
      if (!isRecordingRef.current) return;
      audioRecorder.record();
      if (!isRecordingRef.current) return;
      setRecordUiSec(0);
      setRecordingArmed(true);
    } catch {
      isRecordingRef.current = false;
      setIsRecording(false);
      setRecordingArmed(false);
      setRecordUiSec(0);
    }
  }, [audioRecorder]);

  const handleVoicePressOut = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);
    setRecordingArmed(false);
    setRecordUiSec(0);
    onSendingChange?.(true);
    try {
      // 先 stop：避免在 ensureRoomId 等待期间仍占用麦克风；并用返回值拿到可靠时长（避免 recorderState 500ms 轮询滞后）
      const stopped = (await audioRecorder.stop()) as { uri?: string | null; durationMillis?: number } | undefined;
      const recAny = audioRecorder as { uri?: string | null; _getState?: () => { _durationMs?: number } };
      const uri = stopped?.uri ?? recAny.uri ?? null;
      const durMs =
        (typeof stopped?.durationMillis === 'number' ? stopped.durationMillis : undefined) ??
        recAny._getState?.()?._durationMs ??
        recorderState.durationMillis ??
        0;
      const dur = Math.max(0, Math.round(durMs / 1000));

      const rid = await ensureRoomId();
      if (!rid) {
        Alert.alert(t('common.tip'), t('im.imNotReadySendFirst'));
        return;
      }
      if (!uri) {
        Alert.alert(t('common.tip'), t('im.voiceSendFailed'));
        return;
      }
      if (dur < 1) {
        Alert.alert(t('common.tip'), t('im.recordTooShort'));
        return;
      }
      if (dur > 60) {
        Alert.alert(t('common.tip'), t('im.voiceMax60'));
        return;
      }
      // 与 iOS/Android 一致使用 audio/mp4（.m4a 常见 MIME）。鸿蒙曾用 audio/m4a 可能导致后端/RC 存取与 iOS 不一致，出现「鸿蒙发的无声、iOS 发的正常」。
      const msg = await uploadFile(
        rid,
        uri,
        `voice_${Date.now()}.m4a`,
        'audio/mp4',
        `${dur}"`,
        onUploadProgress
      );
      if (!msg?._id) {
        Alert.alert(t('common.tip'), t('im.voiceSendFailed'));
        return;
      }
      setVoiceDurationMap((prev) => {
        const next = { ...prev, [msg._id]: dur };
        saveVoiceDurations(next).catch(() => {});
        return next;
      });
      appendUploaded(msg, rid);
    } catch (e) {
      const detail = e instanceof Error && e.message ? e.message : t('im.voiceSendFailed');
      Alert.alert(t('common.tip'), detail);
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
