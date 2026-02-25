/**
 * HarmonyAudioModule — RNOH TurboModule
 * 使用 @ohos.multimedia.media 的 AVRecorder / AVPlayer 实现录音与播放。
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import media from '@ohos.multimedia.media';
import fs from '@ohos.file.fs';
import abilityAccessCtrl from '@ohos.abilityAccessCtrl';

const TAG = 'HarmonyAudioModule';

export class AudioTurboModule extends AnyThreadTurboModule {
  static readonly NAME = 'HarmonyAudioModule';

  private recorder: media.AVRecorder | null = null;
  private recordFilePath: string = '';
  private recordFd: number = -1;
  private recordStartTime: number = 0;

  private player: media.AVPlayer | null = null;
  private playerPlaying: boolean = false;
  private playerCurrentTimeMs: number = 0;
  private playerDurationMs: number = 0;
  private playerFinished: boolean = false;

  constructor(ctx: AnyThreadTurboModuleContext) {
    super(ctx);
  }

  /* ── 权限 ── */

  async requestMicPermission(callback: (err: string | null, granted: boolean) => void): Promise<void> {
    try {
      const atManager = abilityAccessCtrl.createAtManager();
      const result = await atManager.requestPermissionsFromUser(
        this.ctx.uiAbilityContext,
        ['ohos.permission.MICROPHONE']
      );
      const granted = result.authResults[0] === 0;
      callback(null, granted);
    } catch (e) {
      callback(String(e), false);
    }
  }

  /* ── 录音 ── */

  async prepareRecorder(callback: (err: string | null) => void): Promise<void> {
    try {
      if (this.recorder) {
        try { await this.recorder.release(); } catch (_) {}
        this.recorder = null;
      }
      this.recorder = await media.createAVRecorder();

      const filesDir = this.ctx.uiAbilityContext.filesDir;
      this.recordFilePath = filesDir + '/voice_' + Date.now() + '.m4a';
      const file = fs.openSync(this.recordFilePath, fs.OpenMode.READ_WRITE | fs.OpenMode.CREATE);
      this.recordFd = file.fd;

      const avConfig: media.AVRecorderConfig = {
        audioSourceType: media.AudioSourceType.AUDIO_SOURCE_TYPE_MIC,
        profile: {
          audioBitrate: 96000,
          audioChannels: 1,
          audioCodec: media.CodecMimeType.AUDIO_AAC,
          audioSampleRate: 44100,
          fileFormat: media.ContainerFormatType.CFT_MPEG_4A,
        },
        url: 'fd://' + this.recordFd,
      };

      await this.recorder.prepare(avConfig);
      callback(null);
    } catch (e) {
      callback('prepareRecorder failed: ' + String(e));
    }
  }

  async startRecording(callback: (err: string | null) => void): Promise<void> {
    try {
      if (!this.recorder) {
        callback('recorder not prepared');
        return;
      }
      await this.recorder.start();
      this.recordStartTime = Date.now();
      callback(null);
    } catch (e) {
      callback('startRecording failed: ' + String(e));
    }
  }

  async stopRecording(callback: (err: string | null, uri: string | null, durationMs: number) => void): Promise<void> {
    try {
      if (!this.recorder) {
        callback('recorder not started', null, 0);
        return;
      }
      const durationMs = Date.now() - this.recordStartTime;
      await this.recorder.stop();
      await this.recorder.release();
      this.recorder = null;

      if (this.recordFd >= 0) {
        fs.closeSync(this.recordFd);
        this.recordFd = -1;
      }

      const uri = 'file://' + this.recordFilePath;
      callback(null, uri, durationMs);
    } catch (e) {
      callback('stopRecording failed: ' + String(e), null, 0);
    }
  }

  /* ── 播放 ── */

  async startPlayer(url: string, callback: (err: string | null) => void): Promise<void> {
    try {
      if (this.player) {
        try { await this.player.release(); } catch (_) {}
        this.player = null;
      }
      this.playerPlaying = false;
      this.playerCurrentTimeMs = 0;
      this.playerDurationMs = 0;
      this.playerFinished = false;

      const player = await media.createAVPlayer();
      this.player = player;

      player.on('stateChange', (state: string) => {
        if (state === 'playing') {
          this.playerPlaying = true;
          this.playerFinished = false;
        } else if (state === 'completed' || state === 'stopped') {
          this.playerPlaying = false;
          this.playerFinished = true;
        } else if (state === 'paused') {
          this.playerPlaying = false;
        } else if (state === 'prepared') {
          player.play();
        }
      });

      player.on('timeUpdate', (timeMs: number) => {
        this.playerCurrentTimeMs = timeMs;
      });

      player.on('durationUpdate', (durationMs: number) => {
        this.playerDurationMs = durationMs;
      });

      player.on('error', () => {
        this.playerPlaying = false;
      });

      player.url = url;
      callback(null);
    } catch (e) {
      callback('startPlayer failed: ' + String(e));
    }
  }

  async stopPlayer(callback: (err: string | null) => void): Promise<void> {
    try {
      if (this.player) {
        await this.player.stop();
        this.playerPlaying = false;
      }
      callback(null);
    } catch (e) {
      callback('stopPlayer failed: ' + String(e));
    }
  }

  async releasePlayer(callback: (err: string | null) => void): Promise<void> {
    try {
      if (this.player) {
        await this.player.release();
        this.player = null;
        this.playerPlaying = false;
        this.playerCurrentTimeMs = 0;
        this.playerDurationMs = 0;
      }
      callback(null);
    } catch (e) {
      callback('releasePlayer failed: ' + String(e));
    }
  }

  getPlayerStatus(callback: (err: string | null, playing: boolean, currentTimeMs: number, durationMs: number, finished: boolean) => void): void {
    callback(
      null,
      this.playerPlaying,
      this.playerCurrentTimeMs,
      this.playerDurationMs,
      this.playerFinished,
    );
    if (this.playerFinished) {
      this.playerFinished = false;
    }
  }

  /* ── 视频播放（系统播放器） ── */

  async openVideoPlayer(url: string, callback: (err: string | null) => void): Promise<void> {
    try {
      await this.ctx.uiAbilityContext.startAbility({
        action: 'ohos.want.action.viewData',
        uri: url,
        type: 'video/*',
      });
      callback(null);
    } catch (e) {
      callback('openVideoPlayer failed: ' + String(e));
    }
  }
}
