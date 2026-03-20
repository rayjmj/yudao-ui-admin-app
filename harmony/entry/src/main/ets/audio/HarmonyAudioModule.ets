/**
 * HarmonyAudioModule - 鸿蒙音频播放原生模块
 * 使用 @ohos.multimedia.media.AVPlayer 实现音频播放
 * 使用 AVRecorder 实现 IM 语音录制（与 shims/expo-audio.js 对齐）
 */
import { audio } from '@kit.AudioKit';
import { abilityAccessCtrl } from '@kit.AbilityKit';
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import fs from '@ohos.file.fs';
import media from '@ohos.multimedia.media';
import { getRdbAbilityContext } from '../rdb/RdbContextHolder';

const TAG = '[HarmonyAudioModule]';

/** stop 后立即 release 时，封装器可能尚未写完 moov，导致 m4a 不完整；与 release 之间留出时间 */
const RECORDER_STOP_TO_RELEASE_MS = 220;

interface MessageLike {
  message?: string;
}

export class HarmonyAudioModule extends AnyThreadTurboModule {
  static readonly NAME = 'HarmonyAudioModule';

  private player: media.AVPlayer | null = null;
  private isPlaying: boolean = false;
  private currentUrl: string = '';
  private currentState: string = 'idle'; // 添加状态跟踪

  /** 同一 AVPlayer 实例只注册一次事件，切歌用 reset() 复用，减少 createAVPlayer 冷启动延迟 */
  private avPlayerEventsBound: boolean = false;

  private avRecorder: media.AVRecorder | null = null;
  private recordFile: fs.File | null = null;
  private recordFilePath: string = '';
  private recordStartTime: number = 0;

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

  private sleep(ms: number): Promise<void> {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  /** 扫描前若干字节是否出现 MP4「ftyp」box（兼容部分非标准偏移） */
  private bufferLooksLikeMp4(u8: Uint8Array): boolean {
    const n = u8.length;
    if (n < 8) {
      return false;
    }
    const lim = Math.min(n - 4, 64);
    for (let i = 0; i <= lim; i++) {
      if (u8[i] === 0x66 && u8[i + 1] === 0x74 && u8[i + 2] === 0x79 && u8[i + 3] === 0x70) {
        return true;
      }
    }
    return false;
  }

  private fileLooksLikeMp4(path: string): boolean {
    let f: fs.File | null = null;
    try {
      f = fs.openSync(path, fs.OpenMode.READ_ONLY);
      const buf = new ArrayBuffer(128);
      const n = fs.readSync(f.fd, buf, { offset: 0, length: 128 });
      fs.closeSync(f);
      f = null;
      if (n < 8) {
        return false;
      }
      return this.bufferLooksLikeMp4(new Uint8Array(buf, 0, n));
    } catch (e) {
      console.warn(TAG, 'fileLooksLikeMp4:', e);
      if (f !== null) {
        try {
          fs.closeSync(f);
        } catch (_) {
          /* noop */
        }
      }
      return false;
    }
  }

  /**
   * 须在 idle 且设置 url 之前注册 stateChange（官方要求）；每个 AVPlayer 实例只绑一次。
   */
  private attachAvPlayerListeners(): void {
    if (!this.player || this.avPlayerEventsBound) {
      return;
    }
    this.avPlayerEventsBound = true;

    this.player.on('stateChange', async (state: string, _reason: media.StateChangeReason) => {
      if (state === 'idle') {
        this.currentState = 'idle';
      } else if (state === 'initialized') {
        this.currentState = 'initialized';
        const p = this.player;
        if (!p) {
          return;
        }
        try {
          p.audioRendererInfo = {
            usage: audio.StreamUsage.STREAM_USAGE_VOICE_MESSAGE,
            rendererFlags: 0,
          };
        } catch (er) {
          console.warn(TAG, 'audioRendererInfo skipped:', er);
        }
        try {
          await p.prepare();
        } catch (e) {
          console.error(TAG, 'prepare() error:', e);
        }
      } else if (state === 'prepared') {
        this.currentState = 'prepared';
        try {
          if (this.player) {
            this.player.setVolume(1.0);
            await this.player.play();
          }
        } catch (e) {
          console.error(TAG, 'play() after prepared failed:', e);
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

    this.player.on('error', (error) => {
      console.error(TAG, 'Player error:', error);
      this.isPlaying = false;
    });
  }

  /**
   * 播放音频（网络 / 本地 URL）
   * 状态机：idle → 设 url → initialized → prepare → prepared → play。
   * 切歌时 reset() 复用 AVPlayer，避免每次 createAVPlayer 带来的额外起播延迟。
   */
  public async play(url: string): Promise<void> {
    try {
      await this.releaseRecorderInternal();

      if (this.player && this.currentUrl === url) {
        try {
          await this.player.play();
          this.isPlaying = true;
          this.currentState = 'playing';
        } catch (e) {
          console.error(TAG, 'same-url play() failed:', e);
        }
        return;
      }

      if (this.player) {
        try {
          await this.player.reset();
        } catch (e) {
          console.warn(TAG, 'AVPlayer reset failed, recreate:', e);
          await this.releasePlayerInternal();
        }
      }

      if (!this.player) {
        this.player = await media.createAVPlayer();
        this.attachAvPlayerListeners();
      }

      this.currentUrl = url;
      this.player.url = url;
    } catch (error) {
      console.error(TAG, 'play() error:', error);
    }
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

  // --------------------------------------------------------------------------
  // 录音与麦克风权限（expo-audio shim：requestMicPermission / prepareRecorder / …）
  // --------------------------------------------------------------------------

  public requestMicPermission(cb: (err: string | null, granted: boolean) => void): void {
    const ctx = getRdbAbilityContext();
    if (!ctx) {
      cb('UIAbilityContext unavailable', false);
      return;
    }
    const atManager = abilityAccessCtrl.createAtManager();
    atManager
      .requestPermissionsFromUser(ctx, ['ohos.permission.MICROPHONE'])
      .then((data) => {
        const code = data.authResults[0];
        // 与 abilityAccessCtrl.GrantStatus.PERMISSION_GRANTED 一致（通常为 0）
        const granted = code === 0;
        cb(null, granted);
      })
      .catch((e: Error) => cb(this.errToString(e), false));
  }

  public prepareRecorder(cb: (err: string | null) => void): void {
    void this.prepareRecorderAsync()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  private async prepareRecorderAsync(): Promise<void> {
    await this.releaseRecorderInternal();
    await this.releasePlayerInternal();

    try {
      const ctx = getRdbAbilityContext();
      if (!ctx) {
        throw new Error('UIAbilityContext unavailable');
      }

      this.recordFilePath = `${ctx.filesDir}/im_voice_${Date.now()}.m4a`;
      this.recordFile = fs.openSync(
        this.recordFilePath,
        fs.OpenMode.READ_WRITE | fs.OpenMode.CREATE | fs.OpenMode.TRUNC,
      );

      this.avRecorder = await media.createAVRecorder();

      // 语音消息：专用采集类型利于降噪/AGC；48k + 较高码率减轻 AAC 颗粒感「杂音」
      const avProfile: media.AVRecorderProfile = {
        audioBitrate: 192000,
        audioChannels: 1,
        audioCodec: media.CodecMimeType.AUDIO_AAC,
        audioSampleRate: 48000,
        fileFormat: media.ContainerFormatType.CFT_MPEG_4A,
      };

      const avConfig: media.AVRecorderConfig = {
        audioSourceType: media.AudioSourceType.AUDIO_SOURCE_TYPE_VOICE_MESSAGE,
        profile: avProfile,
        url: `fd://${this.recordFile.fd}`,
      };

      await this.avRecorder.prepare(avConfig);
    } catch (e) {
      await this.releaseRecorderInternal();
      throw e instanceof Error ? e : new Error(String(e));
    }
  }

  public startRecording(cb: (err: string | null) => void): void {
    if (!this.avRecorder) {
      cb('Recorder not prepared');
      return;
    }
    this.recordStartTime = Date.now();
    this.avRecorder
      .start()
      .then(() => cb(null))
      .catch((e: Error) => cb(this.errToString(e)));
  }

  public stopRecording(cb: (err: string | null, payload?: string) => void): void {
    void this.stopRecordingAsync(cb);
  }

  private async stopRecordingAsync(cb: (err: string | null, payload?: string) => void): Promise<void> {
    const startedAt = this.recordStartTime;
    const path = this.recordFilePath;
    let durationMs = startedAt > 0 ? Math.max(0, Date.now() - startedAt) : 0;

    try {
      if (this.avRecorder) {
        try {
          await this.avRecorder.stop();
        } catch (e) {
          console.warn(TAG, 'recorder stop:', e);
        }
        try {
          await this.sleep(RECORDER_STOP_TO_RELEASE_MS);
          await this.avRecorder.release();
        } catch (e) {
          console.warn(TAG, 'recorder release:', e);
        }
        this.avRecorder = null;
      }

      if (this.recordFile) {
        try {
          // release 后须把内核缓冲区刷入文件再关 fd，否则易出现「能上传但 moov/尾帧不全 → 同机播放无声」
          fs.fsyncSync(this.recordFile.fd);
        } catch (e) {
          console.warn(TAG, 'record fsyncSync:', e);
        }
        try {
          fs.closeSync(this.recordFile);
        } catch (e) {
          console.warn(TAG, 'record file close:', e);
        }
        this.recordFile = null;
      }

      this.recordFilePath = '';
      this.recordStartTime = 0;

      const uri = path.length > 0 ? `file://${path}` : '';
      let fileSize = 0;
      if (path.length > 0) {
        try {
          fileSize = fs.statSync(path).size;
        } catch (e) {
          console.warn(TAG, 'record stat:', e);
        }
      }
      if (path.length > 0 && fileSize < 32) {
        cb('Recording file empty or unreadable');
        return;
      }
      if (path.length > 0 && !this.fileLooksLikeMp4(path)) {
        console.error(TAG, 'recorded file missing MP4 ftyp, size=', fileSize, 'path=', path);
        cb('Recording file is incomplete (not a valid M4A). Try again.');
        return;
      }
      // RNOH TurboModule 对多参数回调支持不稳定：用单 JSON 字符串回传，由 JS 解析
      cb(null, JSON.stringify({ uri, durationMs, size: fileSize }));
    } catch (error) {
      await this.releaseRecorderInternal();
      cb(this.errToString(error as Error));
    }
  }

  private async releaseRecorderInternal(): Promise<void> {
    if (this.avRecorder) {
      try {
        await this.avRecorder.release();
      } catch (_) {
        /* noop */
      }
      this.avRecorder = null;
    }
    if (this.recordFile) {
      try {
        fs.fsyncSync(this.recordFile.fd);
      } catch (_) {
        /* noop */
      }
      try {
        fs.closeSync(this.recordFile);
      } catch (_) {
        /* noop */
      }
      this.recordFile = null;
    }
    this.recordFilePath = '';
    this.recordStartTime = 0;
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
      this.avPlayerEventsBound = false;
    }
  }
}
