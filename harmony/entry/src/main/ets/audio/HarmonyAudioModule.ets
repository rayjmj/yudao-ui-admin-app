/**
 * HarmonyAudioModule - 鸿蒙音频播放原生模块
 * 使用 @ohos.multimedia.media.AVPlayer 实现音频播放
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import media from '@ohos.multimedia.media';

const TAG = '[HarmonyAudioModule]';

interface MessageLike {
  message?: string;
}

export class HarmonyAudioModule extends AnyThreadTurboModule {
  static readonly NAME = 'HarmonyAudioModule';

  private player: media.AVPlayer | null = null;
  private isPlaying: boolean = false;
  private currentUrl: string = '';
  private currentState: string = 'idle'; // 添加状态跟踪

  private errToString(e: string | Error | MessageLike | null | undefined): string {
    if (!e) return 'Unknown error';
    if (typeof e === 'string') return e;
    if (e instanceof Error) return e.message;
    if (typeof e.message === 'string') return e.message;
    return 'Unknown error';
  }

  constructor(ctx: AnyThreadTurboModuleContext) {
    super(ctx);
    console.log(TAG, 'Module initialized');
  }

  /**
   * 播放音频
   */
  public async play(url: string): Promise<void> {
    const playAsync = async () => {
      try {
        // 如果已有播放器且 URL 相同，直接播放
        if (this.player && this.currentUrl === url) {
          await this.player.play();
          this.isPlaying = true;
          return;
        }

        // 释放旧播放器
        await this.releasePlayerInternal();

        // 创建新播放器
        this.player = await media.createAVPlayer();
        this.currentUrl = url;

        // 设置状态监听
        this.player.on('stateChange', async (state: string, reason: media.StateChangeReason) => {
          if (state === 'idle') {
            this.currentState = 'idle';
          } else if (state === 'initialized') {
            this.currentState = 'initialized';
          } else if (state === 'prepared') {
            this.currentState = 'prepared';
            try {
              if (this.player) {
                await this.player.play();
              }
            } catch (e) {
              console.error(TAG, 'Failed to start playback:', e);
            }
          } else if (state === 'playing') {
            this.isPlaying = true;
            this.currentState = 'playing';
          } else if (state === 'paused') {
            this.isPlaying = false;
            this.currentState = 'paused';
          } else if (state === 'stopped') {
            this.isPlaying = false;
            this.currentState = 'stopped';
          } else if (state === 'completed') {
            this.isPlaying = false;
            this.currentState = 'completed';
          }
        });

        // 设置错误监听
        this.player.on('error', (error) => {
          console.error(TAG, 'Player error:', error);
          this.isPlaying = false;
        });

        // 设置 URL
        this.player.url = url;

        // 等待一下，让状态变化
        setTimeout(async () => {
          if (this.player && (this.player.state === 'idle' || this.player.state === 'initialized')) {
            try {
              await this.player.prepare();
            } catch (e) {
              console.error(TAG, 'prepare() failed:', e);
            }
          }
        }, 100);

      } catch (error) {
        console.error(TAG, 'play() error:', error);
      }
    };

    playAsync();
  }

  // ============================================================================
  // JS 侧兼容接口（与 src/platform/audioPlayer.ts / shims/expo-audio.js 对齐）
  // 说明：历史上 JS 侧使用 callback 风格：startPlayer(url, cb)/stopPlayer(cb)/releasePlayer(cb) 等
  // 这里提供同名方法，内部转调 Promise 风格的 play/pause/stop/release
  // ============================================================================

  public startPlayer(url: string, cb: (err: string | null) => void): void {
    this.play(url)
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public stopPlayer(cb: (err: string | null) => void): void {
    this.stop()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public releasePlayer(cb: (err: string | null) => void): void {
    this.release()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public pausePlayer(cb: (err: string | null) => void): void {
    this.pause()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public resumePlayer(cb: (err: string | null) => void): void {
    this.resume()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public getPlayerStatus(
    cb: (
      err: string | null,
      playing: boolean,
      currentTimeMs: number,
      durationMs: number,
      finished: boolean
    ) => void
  ): void {
    try {
      if (!this.player) {
        cb(null, false, 0, 0, false);
        return;
      }
      const currentTimeMs: number = Math.max(0, Math.floor(this.player.currentTime));
      const durationMs: number = Math.max(0, Math.floor(this.player.duration));
      const finished = this.currentState === 'completed';
      cb(null, this.isPlaying === true, currentTimeMs, durationMs, finished);
    } catch (e) {
      cb(this.errToString(e as Error), false, 0, 0, false);
    }
  }

  /**
   * 暂停播放
   */
  public async pause(): Promise<void> {
    try {
      console.log(TAG, 'pause() called');
      if (this.player && this.isPlaying) {
        await this.player.pause();
        this.isPlaying = false;
        console.log(TAG, 'Paused');
      }
    } catch (error) {
      console.error(TAG, 'pause() error:', error);
      return Promise.reject(new Error('Pause failed'));
    }
  }

  /**
   * 停止播放
   */
  public async stop(): Promise<void> {
    try {
      console.log(TAG, 'stop() called');
      if (this.player) {
        await this.player.stop();
        this.isPlaying = false;
        console.log(TAG, 'Stopped');
      }
    } catch (error) {
      console.error(TAG, 'stop() error:', error);
      return Promise.reject(new Error('Stop failed'));
    }
  }

  /**
   * 释放播放器资源
   */
  public async release(): Promise<void> {
    try {
      console.log(TAG, 'release() called');
      await this.releasePlayerInternal();
    } catch (error) {
      console.error(TAG, 'release() error:', error);
      return Promise.reject(new Error('Release failed'));
    }
  }

  /**
   * 获取播放状态
   */
  public getState(): string {
    return this.currentState;
  }

  /**
   * 恢复播放（内部使用；JS 侧通过 resumePlayer 调用）
   */
  public async resume(): Promise<void> {
    try {
      if (this.player) {
        await this.player.play();
        this.isPlaying = true;
      } else if (this.currentUrl) {
        await this.play(this.currentUrl);
      }
    } catch (error) {
      console.error(TAG, 'resume() error:', error);
      return Promise.reject(new Error('Resume failed'));
    }
  }

  /**
   * 内部方法：释放播放器
   */
  private async releasePlayerInternal(): Promise<void> {
    if (this.player) {
      try {
        await this.player.release();
      } catch (e) {
        console.warn(TAG, 'Release error:', e);
      }
      this.player = null;
      this.isPlaying = false;
      this.currentUrl = '';
      this.currentState = 'idle';
    }
  }
}
