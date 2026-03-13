/**
 * 会议/通话 SubWindow 页面 — Web 组件加载 H5 LiveKit 会议
 * 从 AppStorage 读取 meetingHtml 并加载
 * 通过 HarmonyMeetingBridge 接收 H5 挂断回调并关闭窗口
 */
import { webview } from '@kit.ArkWeb';
import { window } from '@kit.ArkUI';
import display from '@ohos.display';

class HarmonyMeetingBridge {
  onCallEnded(): void {
    try {
      // 先停止后台保活，再销毁窗口
      const onEnd = AppStorage.get<() => void>('meetingOnEndCallback');
      if (typeof onEnd === 'function') {
        onEnd();
      }
      const win = AppStorage.get<window.Window>('meetingSubWindowRef');
      if (win) {
        win.destroyWindow();
      }
    } catch (e) {
      console.error('[MeetingSubWindow] onCallEnded failed:', e);
    }
  }

  onMinimize(): void {
    try {
      AppStorage.setOrCreate('meetingMinimized', true);
      const win = AppStorage.get<window.Window>('meetingSubWindowRef');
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
        win.resize(w, h);
        win.moveWindowTo(20, 200);
        win.setWindowTouchable(true);
      }
    } catch (e) {
      console.error('[MeetingSubWindow] onMinimize failed:', e);
    }
  }

  onExpand(): void {
    try {
      AppStorage.setOrCreate('meetingMinimized', false);
      const win = AppStorage.get<window.Window>('meetingSubWindowRef');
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
  @StorageLink('meetingHtml') meetingHtml: string = '';
  @StorageLink('meetingMinimized') isMinimized: boolean = false;
  @State loadError: string = '';
  private webController: webview.WebviewController = new webview.WebviewController();
  private bridge: HarmonyMeetingBridge = new HarmonyMeetingBridge();

  aboutToAppear(): void {
    // 从 AppStorage 读取，由 MeetingTurboModule 写入
  }

  build() {
    Stack() {
      if (this.meetingHtml && this.meetingHtml.length > 0) {
        Web({ src: '', controller: this.webController })
          .javaScriptAccess(true)
          .domStorageAccess(true)
          .mixedMode(MixedMode.All)
          .onControllerAttached(() => {
            try {
              this.webController.registerJavaScriptProxy(this.bridge, 'HarmonyMeetingBridge', ['onCallEnded', 'onMinimize', 'onExpand']);
              this.webController.loadData(this.meetingHtml, 'text/html', 'UTF-8');
            } catch (e) {
              console.error('[MeetingSubWindow] loadData failed:', e);
              this.loadError = 'LOAD_FAILED';
            }
          })
          .onErrorReceive((event) => {
            if (event?.error) {
              try {
                const info = (event.error as { getErrorInfo?: () => { description?: string } }).getErrorInfo?.();
                this.loadError = info?.description ?? 'LOAD_FAILED';
              } catch {
                this.loadError = 'LOAD_FAILED';
              }
            }
          })
          .width('100%')
          .height('100%')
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
          Text($r('app.string.meeting_in_progress_short'))
            .fontSize(12)
            .fontColor('rgba(255,255,255,0.9)')
            .margin({ bottom: 4 })
          Text($r('app.string.meeting_tap_to_expand'))
            .fontSize(11)
            .fontColor('rgba(255,255,255,0.7)')
        }
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
        .backgroundColor('rgba(0,0,0,0.5)')
        .onClick(() => this.bridge.onExpand())
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#0d1117')
  }
}
