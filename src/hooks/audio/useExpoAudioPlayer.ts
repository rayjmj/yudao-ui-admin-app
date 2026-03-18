/**
 * iOS/Android 音频播放 Hook
 * 使用 expo-audio 的 useAudioPlayer Hook
 */
import { useAudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';

export function useExpoAudioPlayer() {
  const player = useAudioPlayer({ uri: '' });
  const completeCallbackRef = useRef<(() => void) | null>(null);

  // 监听播放完成
  useEffect(() => {
    if (player.status === 'idle' && player.currentTime === 0 && completeCallbackRef.current) {
      // 播放完成
      completeCallbackRef.current();
      completeCallbackRef.current = null;
    }
  }, [player.status, player.currentTime]);

  return {
    play: async (url: string) => {
      player.replace({ uri: url });
      player.play();
    },
    pause: () => {
      player.pause();
    },
    stop: () => {
      player.pause();
      player.seekTo(0);
    },
    isPlaying: player.playing,
    onComplete: (callback: () => void) => {
      completeCallbackRef.current = callback;
    },
  };
}
