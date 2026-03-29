/**
 * IM 聊天室语音播放 Hook - 重构版
 *
 * 简化逻辑：
 * 1. 一次只播放一条语音
 * 2. 点击正在播放的 → 暂停
 * 3. 点击暂停的 → 继续播放
 * 4. 点击其他的 → 停止当前，播放新的
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createAudioPlayer, type AudioPlayer } from '../../platform/audioPlayer';

export interface UseVoicePlayerParams {
  /** 获取完整的音频 URL */
  getRcFileUrl: (path?: string) => string;
}

export interface UseVoicePlayerResult {
  /** 播放语音 */
  playVoice: (audioUrl: string, msgId: string) => Promise<void>;

  /** 停止播放 */
  stopVoice: () => void;

  /** 当前正在播放的消息 ID */
  playingMsgId: string | null;

  /** 当前正在播放的完整 URL（用于气泡判断与动画） */
  playingUrl: string | null;

  /** 是否正在播放 */
  isPlaying: boolean;

  /** 播放动画帧 (0-2) */
  playFrame: number;
}

export function useVoicePlayer({ getRcFileUrl }: UseVoicePlayerParams): UseVoicePlayerResult {
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playFrame, setPlayFrame] = useState(0);

  const playerRef = useRef<AudioPlayer | null>(null);
  const animationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 播放动画
  const startAnimation = useCallback(() => {
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
    }
    animationIntervalRef.current = setInterval(() => {
      setPlayFrame((prev) => (prev + 1) % 3);
    }, 320);
  }, []);

  const stopAnimation = useCallback(() => {
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
      animationIntervalRef.current = null;
    }
    setPlayFrame(0);
  }, []);

  // 清理播放器
  const cleanup = useCallback(async () => {
    stopAnimation();
    setIsPlaying(false);
    setPlayingMsgId(null);
    setPlayingUrl(null);

    if (playerRef.current) {
      try {
        await playerRef.current.stop();
      } catch (e) {
        // ignore
      }
      playerRef.current = null;
    }
  }, [stopAnimation]);

  // 播放语音
  const playVoice = useCallback(
    async (audioUrl: string, msgId: string) => {
      try {
        const fullUrl = getRcFileUrl(audioUrl);

        // 场景 1: 点击正在播放的语音 → 暂停
        if (playingMsgId === msgId && isPlaying) {
          if (playerRef.current) {
            await playerRef.current.pause();
            setIsPlaying(false);
            stopAnimation();
          }
          return;
        }

        // 场景 2: 点击暂停的语音 → 继续播放
        if (playingMsgId === msgId && !isPlaying && playerRef.current) {
          await playerRef.current.play(fullUrl);
          setIsPlaying(true);
          setPlayingUrl(fullUrl);
          startAnimation();
          return;
        }

        // 场景 3: 播放新语音 → 停止当前，播放新的
        await cleanup();

        // 创建新播放器
        const player = await createAudioPlayer();
        playerRef.current = player;

        // 设置播放完成回调
        player.onComplete(() => {
          cleanup();
        });

        // 开始播放
        await player.play(fullUrl);
        setPlayingMsgId(msgId);
        setPlayingUrl(fullUrl);
        setIsPlaying(true);
        startAnimation();
      } catch (error) {
        if (__DEV__) console.error('[useVoicePlayer] Play error:', error);
        await cleanup();
      }
    },
    [playingMsgId, isPlaying, getRcFileUrl, cleanup, startAnimation, stopAnimation]
  );

  // 停止播放
  const stopVoice = useCallback(async () => {
    await cleanup();
  }, [cleanup]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    playVoice,
    stopVoice,
    playingMsgId,
    playingUrl,
    isPlaying,
    playFrame,
  };
}
