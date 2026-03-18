/**
 * 跨平台音频播放器 - 简洁版
 *
 * 设计原则：
 * 1. 简单可靠 - 每个平台使用最直接的 API
 * 2. 状态清晰 - 只有必要的状态
 * 3. 易于调试 - 详细的日志
 */

import { Platform } from 'react-native';
import { replaceHarmonyIP } from '../config/harmonyDevConfig';
// iOS/Android：使用 expo-audio，避免 Web 的 Audio API
// eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
const expoAudio: any = (Platform.OS === 'ios' || Platform.OS === 'android') ? require('expo-audio') : null;
// eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
const FileSystem: any = (Platform.OS === 'ios' || Platform.OS === 'android') ? require('expo-file-system/legacy') : null;

// ============================================================================
// HarmonyOS 原生模块类型（与 harmony/entry/src/main/ets/audio/AudioTurboModule.ts 对齐）
// ============================================================================
type HarmonyNativeAudio = {
  // callback 风格（历史接口 / shims/expo-audio.js 使用）
  startPlayer?: (url: string, cb: (err: string | null) => void) => void;
  stopPlayer?: (cb: (err: string | null) => void) => void;
  releasePlayer?: (cb: (err: string | null) => void) => void;
  pausePlayer?: (cb: (err: string | null) => void) => void;
  resumePlayer?: (cb: (err: string | null) => void) => void;
  getPlayerStatus?: (
    cb: (err: string | null, playing: boolean, currentTimeMs: number, durationMs: number, finished: boolean) => void
  ) => void;

  // Promise 风格（当前 ETS 模块也提供）
  play?: (url: string) => Promise<void>;
  pause?: () => Promise<void>;
  stop?: () => Promise<void>;
  release?: () => Promise<void>;
  getState?: () => string;
};

// ============================================================================
// 类型定义
// ============================================================================

export type AudioPlayerState = 'idle' | 'playing' | 'paused' | 'stopped';

export interface AudioPlayer {
  /** 加载并播放音频 */
  play(url: string): Promise<void>;

  /** 暂停播放 */
  pause(): Promise<void>;

  /** 停止并释放资源 */
  stop(): Promise<void>;

  /** 获取当前状态 */
  getState(): AudioPlayerState;

  /** 设置播放完成回调 */
  onComplete(callback: () => void): void;
}

// ============================================================================
// 工厂函数
// ============================================================================

export async function createAudioPlayer(): Promise<AudioPlayer> {
  const platform = Platform.OS;

  if (__DEV__) {
    console.log('[AudioPlayer] Creating player for platform:', platform);
  }

  if (platform === 'ios' || platform === 'android') {
    return createExpoPlayer();
  }

  if ((platform as string) === 'harmony') {
    return createHarmonyPlayer();
  }

  // 其他平台返回空实现
  return createStubPlayer();
}

// ============================================================================
// iOS/Android 实现 (Expo Audio)
// ============================================================================

function createExpoPlayer(): AudioPlayer {
  let player: any | null = null;
  let state: AudioPlayerState = 'idle';
  let completeCallback: (() => void) | null = null;
  let currentUrl: string | null = null;
  let pausedAtSec = 0;
  let pausedNeedsRebuild = false;
  let checkInterval: ReturnType<typeof setInterval> | null = null;
  let endTimeout: ReturnType<typeof setTimeout> | null = null;
  let hasActuallyPlayed = false;

  const setState = (newState: AudioPlayerState) => {
    if (state !== newState) {
      state = newState;
      if (__DEV__) {
        console.log('[ExpoPlayer] State changed:', newState);
      }
    }
  };

  const cleanup = () => {
    if (checkInterval) {
      clearInterval(checkInterval);
      checkInterval = null;
    }
    if (endTimeout) {
      clearTimeout(endTimeout);
      endTimeout = null;
    }
    if (player) {
      try {
        const anyPlayer = player as { stop?: () => void; pause?: () => void; remove?: () => void };
        if (typeof anyPlayer.stop === 'function') anyPlayer.stop();
        else if (typeof anyPlayer.pause === 'function') anyPlayer.pause();
        anyPlayer.remove?.();
      } catch {
        // ignore
      }
      player = null;
    }
    currentUrl = null;
    pausedAtSec = 0;
    pausedNeedsRebuild = false;
    hasActuallyPlayed = false;
  };

  // 仅释放底层播放器（保留 pausedAtSec/currentUrl 用于“重建 + seek”续播）
  const disposePlayerOnly = () => {
    if (checkInterval) {
      clearInterval(checkInterval);
      checkInterval = null;
    }
    if (endTimeout) {
      clearTimeout(endTimeout);
      endTimeout = null;
    }
    if (player) {
      try {
        const anyPlayer = player as { stop?: () => void; pause?: () => void; remove?: () => void };
        if (typeof anyPlayer.stop === 'function') anyPlayer.stop();
        else if (typeof anyPlayer.pause === 'function') anyPlayer.pause();
        anyPlayer.remove?.();
      } catch {
        // ignore
      }
      player = null;
    }
    hasActuallyPlayed = false;
  };

  return {
    async play(url: string) {
      try {
        if (!expoAudio) throw new Error('expo-audio not available');

        // 确保静音键下也能出声
        await expoAudio.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });

        // 同一条语音 + 暂停状态：统一走“重建 + seek”续播（最稳定，避免依赖 pause/resume 能力）
        // - 若 player 仍存在：先释放
        // - 若 player 已释放：直接重建
        if (state === 'paused' && currentUrl === url && pausedAtSec > 0) {
          if (player) disposePlayerOnly();
          pausedNeedsRebuild = true;
        }

        // 新音频或非暂停续播：清理并重建播放器，从头播放
        // 注意：当处于暂停续播时，不要调用 cleanup()，否则会清掉 pausedAtSec
        if (!(state === 'paused' && currentUrl === url && pausedNeedsRebuild && pausedAtSec > 0)) {
          cleanup();
        }

        // iOS 对部分远程流更稳定：先下载到缓存再播
        let playUri = url;
        try {
          if (FileSystem && url.startsWith('http')) {
            const fileName = `voice_${encodeURIComponent(url)}.m4a`;
            const target = `${FileSystem.cacheDirectory ?? ''}${fileName}`;
            const info = await FileSystem.getInfoAsync(target);
            if (!info.exists) {
              await FileSystem.downloadAsync(url, target);
            }
            playUri = target;
          }
        } catch (e) {
          console.warn('[ExpoPlayer] download failed, fallback to remote url', e);
          playUri = url;
        }

        player = expoAudio.createAudioPlayer(playUri);
        currentUrl = url;
        hasActuallyPlayed = false;
        pausedNeedsRebuild = false;

        // 若是从暂停恢复且我们记录了时间，尝试 seek 到对应位置
        if (pausedAtSec > 0) {
          try {
            const anyPlayer = player as { seekTo?: (sec: number) => void };
            if (typeof anyPlayer.seekTo === 'function') {
              anyPlayer.seekTo(pausedAtSec);
            }
          } catch {
            // ignore
          }
        }

        // 兜底：按 60s 上限自动结束，避免动画/状态卡死
        endTimeout = setTimeout(() => {
          cleanup();
          setState('stopped');
          completeCallback?.();
        }, 61000);

        // 通过轮询状态检测完成（部分平台 status 事件不稳定）
        // 关键：必须先观察到“确实开始播放/进度推进”，才允许判定结束，避免 iOS 初始状态误判直接 stop
        checkInterval = setInterval(() => {
          try {
            const s = (player as any)?.currentStatus ?? null;
            const ct = typeof s?.currentTime === 'number' ? s.currentTime : 0;
            const dur = typeof s?.duration === 'number' ? s.duration : 0;
            const playing = s?.playing === true;

            if (playing || ct > 0.2) {
              hasActuallyPlayed = true;
            }

            const didFinish = s?.didJustFinish === true;
            const nearEnd = hasActuallyPlayed && dur > 0 && ct >= dur - 0.15;

            // 注意：不要用 “playing=false && ct>0.5” 作为结束条件，iOS 上很容易误判
            if (didFinish || nearEnd) {
              cleanup();
              setState('stopped');
              completeCallback?.();
            }
          } catch {
            // ignore
          }
        }, 250);

        player.play();
        setState('playing');

        if (__DEV__) {
          console.log('[ExpoPlayer] Playing:', url);
        }
      } catch (error) {
        console.error('[ExpoPlayer] Play error:', error);
        cleanup();
        setState('stopped');
        throw error;
      }
    },

    async pause() {
      if (player && state === 'playing') {
        try {
          // 记录当前时间，便于没有 pause 能力时也能续播
          const anyPlayerAny = player as any;
          const ct = anyPlayerAny?.currentTime ?? anyPlayerAny?.currentStatus?.currentTime ?? 0;
          pausedAtSec = typeof ct === 'number' && Number.isFinite(ct) ? Math.max(0, ct) : 0;

          // expo-audio 在部分环境下不提供 pause()，且 stop() 会回到开头。
          // 这里统一采用“释放播放器 + 记录时间”的暂停策略，续播时重建 + seekTo。
          pausedNeedsRebuild = pausedAtSec > 0;
          disposePlayerOnly();

          setState('paused');
          if (__DEV__) {
            console.log('[ExpoPlayer] Paused');
          }
        } catch (error) {
          console.error('[ExpoPlayer] Pause error:', error);
        }
      }
    },

    async stop() {
      cleanup();
      setState('stopped');
      if (__DEV__) {
        console.log('[ExpoPlayer] Stopped');
      }
    },

    getState() {
      return state;
    },

    onComplete(callback) {
      completeCallback = callback;
    },
  };
}

// ============================================================================
// HarmonyOS 实现 (使用 TurboModuleRegistry)
// ============================================================================

function createHarmonyPlayer(): AudioPlayer {
  let state: AudioPlayerState = 'idle';
  let completeCallback: (() => void) | null = null;
  let checkInterval: ReturnType<typeof setInterval> | null = null;
  let currentUrl: string | null = null;

  // 获取原生模块
  const getNativeModule = (): HarmonyNativeAudio | null => {
    try {
      const { TurboModuleRegistry } = require('react-native');
      return (TurboModuleRegistry as any).get?.('HarmonyAudioModule') as HarmonyNativeAudio;
    } catch (e) {
      console.error('[HarmonyPlayer] Failed to get native module:', e);
      return null;
    }
  };

  const native = getNativeModule();

  if (!native) {
    console.warn('[HarmonyPlayer] Native module not available');
    return createStubPlayer();
  }

  const setState = (newState: AudioPlayerState) => {
    state = newState;
  };

  const cleanup = () => {
    if (checkInterval) {
      clearInterval(checkInterval);
      checkInterval = null;
    }
  };

  return {
    async play(url: string) {
      try {
        const finalUrl = replaceHarmonyIP(url);
        // 暂停后继续：如果同一 URL 且原生支持 resumePlayer，则直接续播
        if (state === 'paused' && currentUrl === finalUrl && typeof native.resumePlayer === 'function') {
          await new Promise<void>((resolve, reject) => {
            native.resumePlayer?.((err: string | null) => (err ? reject(new Error(err)) : resolve()));
          });
          setState('playing');
        } else {
          if (typeof native.startPlayer === 'function') {
            await new Promise<void>((resolve, reject) => {
              native.startPlayer?.(finalUrl, (err: string | null) => (err ? reject(new Error(err)) : resolve()));
            });
          } else if (typeof native.play === 'function') {
            await native.play(finalUrl);
          } else {
            throw new Error('Harmony native audio does not implement startPlayer/play');
          }
          setState('playing');
          currentUrl = finalUrl;
        }

        // 定期检查状态（用于检测播放完成）
        cleanup();
        checkInterval = setInterval(() => {
          try {
            if (typeof native.getPlayerStatus === 'function') {
              // 兼容 callback 风格：getPlayerStatus(err, playing, currentTimeMs, durationMs, finished)
              native.getPlayerStatus((_: string | null, playing: boolean, _ct: number, _dur: number, finished: boolean) => {
                if (!playing && finished) {
                  cleanup();
                  setState('stopped');
                  completeCallback?.();
                }
              });
            } else if (typeof native.getState === 'function') {
              const s = native.getState();
              if (s === 'completed') {
                cleanup();
                setState('stopped');
                completeCallback?.();
              }
            }
          } catch (e) {
            console.error('[HarmonyPlayer] Error checking state:', e);
          }
        }, 500);
      } catch (error) {
        console.error('[HarmonyPlayer] Play error:', error);
        cleanup();
        setState('stopped');
        throw error;
      }
    },

    async pause() {
      if (state === 'playing') {
        try {
          if (typeof native.pausePlayer === 'function') {
            await new Promise<void>((resolve, reject) => {
              native.pausePlayer?.((err: string | null) => (err ? reject(new Error(err)) : resolve()));
            });
          } else if (typeof native.pause === 'function') {
            await native.pause();
          } else {
            await new Promise<void>((resolve, reject) => {
              if (typeof native.stopPlayer !== 'function') {
                reject(new Error('Harmony native audio does not implement pause/stopPlayer'));
                return;
              }
              native.stopPlayer((err: string | null) => (err ? reject(new Error(err)) : resolve()));
            });
          }
          setState('paused');
        } catch (error) {
          console.error('[HarmonyPlayer] Pause error:', error);
        }
      }
    },

    async stop() {
      try {
        cleanup();
        if (typeof native.stopPlayer === 'function') {
          await new Promise<void>((resolve, reject) => {
            native.stopPlayer?.((err: string | null) => (err ? reject(new Error(err)) : resolve()));
          });
        } else if (typeof native.stop === 'function') {
          await native.stop();
        }

        if (typeof native.releasePlayer === 'function') {
          await new Promise<void>((resolve, reject) => {
            native.releasePlayer?.((err: string | null) => (err ? reject(new Error(err)) : resolve()));
          });
        } else if (typeof native.release === 'function') {
          await native.release();
        }
        setState('stopped');
        currentUrl = null;
      } catch (error) {
        console.error('[HarmonyPlayer] Stop error:', error);
      }
    },

    getState() {
      return state;
    },

    onComplete(callback) {
      completeCallback = callback;
    },
  };
}

// ============================================================================
// Stub 实现 (用于不支持的平台或测试)
// ============================================================================

function createStubPlayer(): AudioPlayer {
  let state: AudioPlayerState = 'idle';
  let completeCallback: (() => void) | null = null;
  let playTimeout: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (playTimeout) {
      clearTimeout(playTimeout);
      playTimeout = null;
    }
  };

  return {
    async play(url: string) {
      if (__DEV__) {
        console.warn('[StubPlayer] play() called with:', url);
        console.warn('[StubPlayer] No audio will be played (stub implementation)');
      }

      cleanup();
      state = 'playing';

      // 模拟播放 30 秒后完成（语音消息平均时长）
      playTimeout = setTimeout(() => {
        state = 'stopped';
        completeCallback?.();
        if (__DEV__) {
          console.warn('[StubPlayer] Simulated playback completed');
        }
      }, 30000);
    },

    async pause() {
      if (__DEV__) {
        console.warn('[StubPlayer] pause() called');
      }
      cleanup();
      state = 'paused';
    },

    async stop() {
      if (__DEV__) {
        console.warn('[StubPlayer] stop() called');
      }
      cleanup();
      state = 'stopped';
    },

    getState() {
      return state;
    },

    onComplete(callback) {
      completeCallback = callback;
    },
  };
}
