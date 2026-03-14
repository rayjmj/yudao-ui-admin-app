/**
 * MeetingTurboModule — 会议/通话原生能力
 * SubWindow 小窗、后台保活（长时任务 + AVSession）
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { window } from '@kit.ArkUI';
import display from '@ohos.display';
import { startMeetingBackground, stopMeetingBackground } from './MeetingBackgroundService';
import { setMeetingOnEndCallback, clearMeetingOnEndCallback } from './MeetingCallbackStore';
import { setMeetingContent, clearMeetingContent, setMainWindowOffset, setMeetingWindowPosition } from './MeetingContentStore';
import { saveMeetingHtmlToFile, clearMeetingHtml } from './MeetingPreferences';

const MEETING_SUB_WINDOW_NAME = 'meeting_sub_window';

interface WindowErr {
  code?: number;
}

interface MainTaskDispatcher {
  asyncDispatch: (task: () => void) => void;
}

interface UIContextWithDispatcher {
  getMainTaskDispatcher?: () => MainTaskDispatcher;
}

class EmptyEventData {
  constructor() {}
}

interface RnInstanceLike {
  emitDeviceEvent?: (name: string, data: EmptyEventData) => void;
}

interface CtxWithRnInstance {
  rnInstance?: RnInstanceLike;
}

function isWindowErrSuccess(err: WindowErr | null | undefined): boolean {
  if (!err) return true;
  return err.code === undefined || err.code === 0;
}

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

      const doCreate = (): void => {
        winStage.createSubWindow(MEETING_SUB_WINDOW_NAME, (err: WindowErr | null, data: window.Window | null) => {
        if (!isWindowErrSuccess(err)) {
          callback('createSubWindow failed: ' + JSON.stringify(err));
          return;
        }
        if (!data) {
          callback('createSubWindow returned null');
          return;
        }

        this.subWindow = data;
        setMeetingContent(html, params, data);
        saveMeetingHtmlToFile(this.ctx.uiAbilityContext, html);

        data.setUIContent('pages/MeetingSubWindow', (uiErr: WindowErr | null) => {
          if (!isWindowErrSuccess(uiErr)) {
            callback('setUIContent failed: ' + JSON.stringify(uiErr));
            this.subWindow = null;
            return;
          }
          try {
            const mainWin = winStage.getMainWindowSync();
            if (mainWin) {
              const props = mainWin.getWindowProperties();
              const rect = props.windowRect;
              setMainWindowOffset(rect.left ?? 0, rect.top ?? 0);
            }
          } catch (_) {}
          data.setWindowBackgroundColor('#0d1117');
          data.setWindowLayoutFullScreen(true);
          data.showWindow((showErr: WindowErr | null) => {
            if (!isWindowErrSuccess(showErr)) {
              callback('showWindow failed: ' + JSON.stringify(showErr));
            } else {
              callback(null);
              // 会议窗口创建成功后，申请后台保活（长时任务 + AVSession）
              let title = (params['title'] as string) || (params['otherName'] as string);
              if (!title) {
                try {
                  title = this.ctx.uiAbilityContext.resourceManager.getStringSync($r('app.string.meeting_in_progress_title').id);
                } catch {
                  title = 'Meeting in progress';
                }
              }
              startMeetingBackground(this.ctx.uiAbilityContext, title).catch(() => {
                console.warn('[MeetingModule] startMeetingBackground failed');
              });
              // 注册挂断回调：H5/小窗挂断时停止后台保活，并通知 RN 更新状态
              const ctx = this.ctx.uiAbilityContext;
              const rnCtx = this.ctx as CtxWithRnInstance;
              const moduleRef = this;
              setMeetingOnEndCallback(() => {
                stopMeetingBackground(ctx).catch(() => {});
                clearMeetingOnEndCallback();
                clearMeetingHtml(ctx);
                moduleRef.subWindow = null;
                try {
                  rnCtx.rnInstance?.emitDeviceEvent?.('MeetingEndedFromNative', new EmptyEventData());
                } catch (_) {}
              });
            }
          });
        });
      });
      };

      const mainDispatcher = (this.ctx.uiAbilityContext as UIContextWithDispatcher).getMainTaskDispatcher?.();
      if (mainDispatcher) {
        mainDispatcher.asyncDispatch(doCreate);
      } else {
        doCreate();
      }
    } catch (e) {
      callback('openMeeting failed: ' + String(e));
    }
  }

  /**
   * 关闭会议 SubWindow，并停止后台保活
   */
  closeMeeting(callback: (err: string | null) => void): void {
    try {
      stopMeetingBackground(this.ctx.uiAbilityContext).catch(() => {
        console.warn('[MeetingModule] stopMeetingBackground failed');
      });
      clearMeetingOnEndCallback();
      clearMeetingContent();
      clearMeetingHtml(this.ctx.uiAbilityContext);
      if (this.subWindow) {
        this.subWindow.destroyWindow();
        this.subWindow = null;
      }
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
        let x = 0;
        let mainLeft = 0;
        let mainTop = 0;
        try {
          const winStage = this.ctx.uiAbilityContext.windowStage;
          if (winStage) {
            const mainWin = winStage.getMainWindowSync();
            if (mainWin) {
              const rect = mainWin.getWindowProperties().windowRect;
              mainLeft = rect.left ?? 0;
              mainTop = rect.top ?? 0;
              setMainWindowOffset(mainLeft, mainTop);
              x = -mainLeft;
            }
          }
        } catch (_) {}
        this.subWindow.moveWindowTo(x, 200);
        try {
          const subRect = this.subWindow.getWindowProperties().windowRect;
          const actualLeft = subRect.left ?? 0;
          if (actualLeft > 0) {
            x = x - actualLeft;
            this.subWindow.moveWindowTo(x, 200);
            setMainWindowOffset(mainLeft + actualLeft, mainTop);
          }
        } catch (_) {}
        setMeetingWindowPosition(x, 200);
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
        // SubWindow 无 hide API，用 resize + move 移出屏幕实现“隐藏”
        this.subWindow.resize(1, 1);
        this.subWindow.moveWindowTo(-10000, -10000);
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
