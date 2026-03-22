/**
 * iOS/Android 音频播放 Hook
 * 使用 expo-audio 的 useAudioPlayer Hook
 */
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';

export function useExpoAudioPlayer() {
  const player = useAudioPlayer({ uri: '' });
  const status = useAudioPlayerStatus(player);
  const completeCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (status.didJustFinish && completeCallbackRef.current) {
      completeCallbackRef.current();
      completeCallbackRef.current = null;
    }
  }, [status.didJustFinish]);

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
