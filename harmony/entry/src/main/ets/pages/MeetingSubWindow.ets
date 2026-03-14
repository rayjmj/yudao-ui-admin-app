/**
 * 会议/通话 SubWindow 页面 — Web 组件加载 H5 LiveKit 会议
 * 从 MeetingContentStore 读取 meetingHtml
 * 通过 HarmonyMeetingBridge 接收 H5 挂断回调并关闭窗口
 */
import { webview } from '@kit.ArkWeb';
import { window } from '@kit.ArkUI';
import { common } from '@kit.AbilityKit';
import display from '@ohos.display';
import { getAndClearMeetingOnEndCallback } from '../meeting/MeetingCallbackStore';
import {
  clearMeetingContent,
  getMeetingHtml,
  getMeetingStartTimeMs,
  getMeetingSubWindowRef,
  getMainWindowOffset,
  getMeetingWindowPosition,
  getMeetingWindowSize,
  setMainWindowOffset,
  setMeetingMinimized,
  setMeetingStartTimeMs,
  setMeetingWindowPosition,
  setMeetingWindowSize,
} from '../meeting/MeetingContentStore';
import { loadMeetingHtml, loadMeetingHtmlFilePath } from '../meeting/MeetingPreferences';

/** 移动小窗：x/y 为主窗口相对坐标，允许负值以贴屏幕左/上边缘 */
function moveSubWindowTo(win: window.Window, x: number, y: number): void {
  win.moveWindowTo(x, y);
}

interface WebErrorInfo {
  description?: string;
}

interface WebError {
  getErrorInfo?: () => WebErrorInfo;
}

class HarmonyMeetingBridge {
  private hostContext: common.UIAbilityContext | null = null;

  setHostContext(ctx: common.UIAbilityContext | null): void {
    this.hostContext = ctx;
  }

  onCallEnded(): void {
    try {
      const onEnd = getAndClearMeetingOnEndCallback();
      if (onEnd) {
        onEnd();
      }
      const win = getMeetingSubWindowRef();
      if (win) {
        win.destroyWindow();
      } else if (this.hostContext) {
        window.getLastWindow(this.hostContext).then((w: window.Window) => {
          if (w) w.destroyWindow();
        }).catch(() => {});
      }
      clearMeetingContent();
    } catch (e) {
      console.error('[MeetingSubWindow] onCallEnded failed:', e);
    }
  }

  onMinimize(): void {
    try {
      setMeetingMinimized(true);
      AppStorage.setOrCreate('meetingMinimized', true);
      const win = getMeetingSubWindowRef();
      if (win) {
        let h = 180;
        let w = 140;
        try {
          const screenH = display.getDefaultDisplaySync().height;
          if (screenH > 0) {
            h = Math.round(screenH * 0.12);
            w = Math.round(h * (140 / 180));
          }
        } catch (_) {}
        setMeetingWindowSize(w, h);
        const offset = getMainWindowOffset();
        let x = -offset.left;
        const y = 200;
        setMeetingWindowPosition(x, y);
        win.resize(w, h);
        moveSubWindowTo(win, x, y);
        try {
          const subRect = win.getWindowProperties().windowRect;
          const actualLeft = subRect.left ?? 0;
          if (actualLeft > 0) {
            x = x - actualLeft;
            moveSubWindowTo(win, x, y);
            setMainWindowOffset(offset.left + actualLeft, offset.top);
            setMeetingWindowPosition(x, y);
          }
        } catch (_) {}
        win.setWindowTouchable(true);
      }
    } catch (e) {
      console.error('[MeetingSubWindow] onMinimize failed:', e);
    }
  }

  onCallConnected(startTimeMs: number): void {
    try {
      setMeetingStartTimeMs(startTimeMs);
    } catch (e) {
      console.error('[MeetingSubWindow] onCallConnected failed:', e);
    }
  }

  onExpand(): void {
    try {
      setMeetingMinimized(false);
      AppStorage.setOrCreate('meetingMinimized', false);
      const win = getMeetingSubWindowRef();
      if (win) {
        win.setWindowLayoutFullScreen(true);
      }
    } catch (e) {
      console.error('[MeetingSubWindow] onExpand failed:', e);
    }
  }
}

@Entry
@Component
struct MeetingSubWindow {
  @State meetingHtml: string = '';
  @State meetingHtmlFile: string = '';
  @StorageLink('meetingMinimized') @Watch('onMinimizedWatch') isMinimized: boolean = false;
  @State loadError: string = '';
  @State durationDisplay: string = '0:00';
  private webController: webview.WebviewController = new webview.WebviewController();
  private bridge: HarmonyMeetingBridge = new HarmonyMeetingBridge();
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private lastDragX: number = 0;
  private lastDragY: number = 0;
  private cachedScreenW: number = 1080;
  private cachedScreenH: number = 1920;
  private cachedSizeW: number = 140;
  private cachedSizeH: number = 180;
  private cachedMainWindowLeft: number = 0;
  private cachedMainWindowTop: number = 0;
  private durationTimerId: number = -1;

  fmtDur(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const mm = m % 60;
      return `${h}:${mm < 10 ? '0' : ''}${mm}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  onMinimizedWatch(): void {
    if (this.isMinimized) {
      const startMs = getMeetingStartTimeMs();
      if (startMs > 0) {
        this.durationDisplay = this.fmtDur(Math.floor((Date.now() - startMs) / 1000));
        if (this.durationTimerId === -1) {
          this.durationTimerId = setInterval(() => {
            const start = getMeetingStartTimeMs();
            if (start > 0) {
              this.durationDisplay = this.fmtDur(Math.floor((Date.now() - start) / 1000));
            }
          }, 1000);
        }
      }
    } else {
      if (this.durationTimerId !== -1) {
        clearInterval(this.durationTimerId);
        this.durationTimerId = -1;
      }
    }
  }

  aboutToAppear(): void {
    let html = '';
    let filePath = '';
    try {
      const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext | null;
      if (ctx) {
        this.bridge.setHostContext(ctx);
        filePath = loadMeetingHtmlFilePath(ctx);
        if (!filePath) {
          html = loadMeetingHtml(ctx);
        }
      }
    } catch (_) {}
    if (!filePath && !html) {
      html = getMeetingHtml();
    }
    this.meetingHtml = html;
    this.meetingHtmlFile = filePath;
    AppStorage.setOrCreate('meetingMinimized', false);
  }

  aboutToDisappear(): void {
    if (this.durationTimerId !== -1) {
      clearInterval(this.durationTimerId);
      this.durationTimerId = -1;
    }
  }

  build() {
    Stack() {
      if ((this.meetingHtmlFile && this.meetingHtmlFile.length > 0) || (this.meetingHtml && this.meetingHtml.length > 0)) {
        Web({ src: '', controller: this.webController })
          .javaScriptAccess(true)
          .domStorageAccess(true)
          .mixedMode(MixedMode.All)
          .onControllerAttached(() => {
            try {
              this.webController.registerJavaScriptProxy(this.bridge, 'HarmonyMeetingBridge', ['onCallEnded', 'onMinimize', 'onExpand', 'onCallConnected']);
              if (this.meetingHtmlFile && this.meetingHtmlFile.length > 0) {
                const url = 'file://' + this.meetingHtmlFile;
                this.webController.loadUrl(url);
              } else {
                this.webController.loadData(this.meetingHtml, 'text/html', 'UTF-8');
              }
            } catch (e) {
              console.error('[MeetingSubWindow] load failed:', e);
              this.loadError = 'LOAD_FAILED';
            }
          })
          .onErrorReceive((event) => {
            if (event?.error) {
              try {
                const info = (event.error as WebError).getErrorInfo?.();
                this.loadError = info?.description ?? 'LOAD_FAILED';
              } catch (_) {
                this.loadError = 'LOAD_FAILED';
              }
            }
          })
          .width('100%')
          .height('100%')
          .visibility(this.isMinimized ? Visibility.Hidden : Visibility.Visible)
      } else {
        Text($r('app.string.meeting_loading'))
          .fontSize(14)
          .fontColor('#8b949e')
      }
      if (this.loadError) {
        Column() {
          Text(this.loadError === 'LOAD_FAILED' ? $r('app.string.meeting_load_failed') : this.loadError)
            .fontSize(14)
            .fontColor('#8b949e')
            .margin({ bottom: 12 })
          Text($r('app.string.meeting_check_network_retry'))
            .fontSize(12)
            .fontColor('#6e7681')
        }
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
      }
      if (this.isMinimized) {
        Column() {
          Row() {
            Text('⋮⋮')
              .fontSize(12)
              .fontColor('rgba(255,255,255,0.5)')
              .margin({ right: 6 })
            Text('📞')
              .fontSize(14)
              .margin({ right: 6 })
            Text($r('app.string.meeting_in_progress_short'))
              .fontSize(13)
              .fontColor('#fff')
              .fontWeight(FontWeight.Medium)
            Text(this.durationDisplay)
              .fontSize(13)
              .fontColor('rgba(255,255,255,0.8)')
              .margin({ left: 8 })
          }
          .width('100%')
          .height(36)
          .justifyContent(FlexAlign.Start)
          .padding({ left: 12, right: 12, top: 8 })
          .gesture(
            PanGesture({ direction: PanDirection.All, distance: 5 })
              .onActionStart(() => {
                const pos = getMeetingWindowPosition();
                this.dragStartX = pos.x;
                this.dragStartY = pos.y;
                this.lastDragX = pos.x;
                this.lastDragY = pos.y;
                const size = getMeetingWindowSize();
                this.cachedSizeW = size.w;
                this.cachedSizeH = size.h;
                const offset = getMainWindowOffset();
                this.cachedMainWindowLeft = offset.left;
                this.cachedMainWindowTop = offset.top;
                try {
                  const d = display.getDefaultDisplaySync();
                  this.cachedScreenW = d.width;
                  this.cachedScreenH = d.height;
                } catch (_) {}
              })
              .onActionUpdate((event: GestureEvent) => {
                const win = getMeetingSubWindowRef();
                if (!win) return;
                const uiCtx = this.getUIContext();
                const offsetXPx = typeof uiCtx.vp2px === 'function' ? uiCtx.vp2px(event.offsetX) : event.offsetX;
                const offsetYPx = typeof uiCtx.vp2px === 'function' ? uiCtx.vp2px(event.offsetY) : event.offsetY;
                const minX = -this.cachedMainWindowLeft;
                const minY = -this.cachedMainWindowTop;
                const maxX = this.cachedScreenW - this.cachedMainWindowLeft - this.cachedSizeW;
                const maxY = this.cachedScreenH - this.cachedMainWindowTop - this.cachedSizeH;
                this.lastDragX = Math.max(minX, Math.min(maxX, this.dragStartX + offsetXPx));
                this.lastDragY = Math.max(minY, Math.min(maxY, this.dragStartY + offsetYPx));
                moveSubWindowTo(win, this.lastDragX, this.lastDragY);
              })
              .onActionEnd(() => {
                const win = getMeetingSubWindowRef();
                if (!win) return;
                const snapThreshold = 60;
                const minX = -this.cachedMainWindowLeft;
                const maxX = this.cachedScreenW - this.cachedMainWindowLeft - this.cachedSizeW;
                const minY = -this.cachedMainWindowTop;
                const maxY = this.cachedScreenH - this.cachedMainWindowTop - this.cachedSizeH;
                let x = this.lastDragX;
                let y = this.lastDragY;
                if (x < minX + snapThreshold) {
                  x = minX;
                } else if (x > maxX - snapThreshold) {
                  x = maxX;
                }
                if (y < minY + snapThreshold) {
                  y = minY;
                } else if (y > maxY - snapThreshold) {
                  y = maxY;
                }
                moveSubWindowTo(win, x, y);
                setMeetingWindowPosition(x, y);
              })
          )
          Column() {
            Text($r('app.string.meeting_tap_to_expand'))
              .fontSize(10)
              .fontColor('rgba(255,255,255,0.7)')
              .margin({ top: 6, bottom: 10 })
            Button($r('app.string.meeting_end_call'))
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .height(32)
              .borderRadius(10)
              .backgroundColor('#e74c3c')
              .onClick(() => {
                try {
                  this.webController.runJavaScript("try{if(typeof window.room!=='undefined'&&window.room){window.room.disconnect(true);}}catch(e){}");
                } catch (_) {}
                this.bridge.onCallEnded();
              })
          }
          .width('100%')
          .layoutWeight(1)
          .justifyContent(FlexAlign.Center)
          .onClick(() => {
              const startMs = getMeetingStartTimeMs();
              if (startMs > 0) {
                const elapsedSec = Math.floor((Date.now() - startMs) / 1000);
                try {
                  this.webController.runJavaScript("try{if(typeof window.__meetingSyncDuration==='function')window.__meetingSyncDuration(" + elapsedSec + ");}catch(e){}");
                } catch (_) {}
              }
              this.bridge.onExpand();
            })
        }
        .width('100%')
        .height('100%')
        .padding(12)
        .backgroundColor('#16213e')
        .borderRadius(16)
        .border({ width: 1, color: 'rgba(255,255,255,0.12)' })
        .shadow({ radius: 12, color: 'rgba(0,0,0,0.3)' })
        .hitTestBehavior(HitTestMode.Block)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#0d1117')
  }
}
