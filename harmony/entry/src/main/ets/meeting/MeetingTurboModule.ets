/**
 * MeetingTurboModule — 会议/通话原生能力
 * SubWindow 小窗、后台保活（长时任务 + AVSession）
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { window } from '@kit.ArkUI';
import display from '@ohos.display';
import { startMeetingBackground, stopMeetingBackground } from './MeetingBackgroundService';

const MEETING_SUB_WINDOW_NAME = 'meeting_sub_window';

export class MeetingTurboModule extends AnyThreadTurboModule {
  static readonly NAME = 'MeetingModule';

  private subWindow: window.Window | null = null;

  constructor(ctx: AnyThreadTurboModuleContext) {
    super(ctx);
  }

  /**
   * 打开会议 — 创建 SubWindow 加载 H5 会议页，并申请后台保活
   * params: { roomName, token, serverUrl, mode, title, html, type, meetingId, callId, ... }
   */
  openMeeting(params: Record<string, Object>, callback: (err: string | null) => void): void {
    try {
      const html = params['html'] as string | undefined;
      if (!html || html.length === 0) {
        callback('html is required');
        return;
      }

      const winStage = this.ctx.uiAbilityContext.windowStage;
      if (!winStage) {
        callback('windowStage not available');
        return;
      }

      AppStorage.setOrCreate('meetingHtml', html);
      AppStorage.setOrCreate('meetingParams', params);
      AppStorage.setOrCreate('meetingMinimized', false);

      winStage.createSubWindow(MEETING_SUB_WINDOW_NAME, (err, data) => {
        if (err) {
          callback('createSubWindow failed: ' + JSON.stringify(err));
          return;
        }
        if (!data) {
          callback('createSubWindow returned null');
          return;
        }

        this.subWindow = data;
        AppStorage.setOrCreate('meetingSubWindowRef', data);

        data.setUIContent('pages/MeetingSubWindow', (uiErr) => {
          if (uiErr) {
            callback('setUIContent failed: ' + JSON.stringify(uiErr));
            this.subWindow = null;
            return;
          }
          data.setWindowBackgroundColor('#0d1117');
          data.setWindowLayoutFullScreen(true);
          data.showWindow((showErr) => {
            if (showErr) {
              callback('showWindow failed: ' + JSON.stringify(showErr));
            } else {
              callback(null);
              // 会议窗口创建成功后，申请后台保活（长时任务 + AVSession）
              let title = (params['title'] as string) || (params['otherName'] as string);
              if (!title) {
                try {
                  title = this.ctx.uiAbilityContext.resourceManager.getStringSync($r('app.string.meeting_in_progress_title').id);
                } catch (_) {
                  title = 'Meeting in progress';
                }
              }
              startMeetingBackground(this.ctx.uiAbilityContext, title).catch((e) => {
                console.warn('[MeetingModule] startMeetingBackground failed:', e);
              });
              // 注册挂断回调：H5 挂断时停止后台保活
              const ctx = this.ctx.uiAbilityContext;
              AppStorage.setOrCreate('meetingOnEndCallback', () => {
                stopMeetingBackground(ctx).catch(() => {});
                AppStorage.delete('meetingOnEndCallback');
              });
            }
          });
        });
      });
    } catch (e) {
      callback('openMeeting failed: ' + String(e));
    }
  }

  /**
   * 关闭会议 SubWindow，并停止后台保活
   */
  closeMeeting(callback: (err: string | null) => void): void {
    try {
      stopMeetingBackground(this.ctx.uiAbilityContext).catch((e) => {
        console.warn('[MeetingModule] stopMeetingBackground failed:', e);
      });
      AppStorage.delete('meetingOnEndCallback');
      if (this.subWindow) {
        this.subWindow.destroyWindow();
        this.subWindow = null;
      }
      AppStorage.delete('meetingHtml');
      AppStorage.delete('meetingParams');
      AppStorage.delete('meetingSubWindowRef');
      AppStorage.delete('meetingMinimized');
      callback(null);
    } catch (e) {
      callback('closeMeeting failed: ' + String(e));
    }
  }

  /**
   * 显示 SubWindow 小窗（可拖拽）
   */
  showSubWindow(params: Record<string, Object>, callback: (err: string | null) => void): void {
    try {
      if (this.subWindow) {
        this.subWindow.showWindow();
        let h = 180;
        let w = 140;
        try {
          const screenH = display.getDefaultDisplaySync().height;
          if (screenH > 0) {
            h = Math.round(screenH * 0.12);
            w = Math.round(h * (140 / 180));
          }
        } catch (_) {}
        this.subWindow.resize(w, h);
        this.subWindow.moveWindowTo(20, 200);
        this.subWindow.setWindowTouchable(true);
      }
      callback(null);
    } catch (e) {
      callback('showSubWindow failed: ' + String(e));
    }
  }

  /**
   * 隐藏 SubWindow 小窗
   */
  hideSubWindow(callback: (err: string | null) => void): void {
    try {
      if (this.subWindow) {
        this.subWindow.hideWindow();
      }
      callback(null);
    } catch (e) {
      callback('hideSubWindow failed: ' + String(e));
    }
  }

  /**
   * 进入系统 PiP（鸿蒙支持情况待验证）
   */
  enterPiPMode(callback: (err: string | null, success: boolean) => void): void {
    try {
      // HarmonyOS PiP API 需根据实际 SDK 支持实现
      callback(null, false);
    } catch (e) {
      callback(String(e), false);
    }
  }

  /**
   * 是否支持系统 PiP
   */
  isPiPSupported(callback: (supported: boolean) => void): void {
    callback(false);
  }
}
