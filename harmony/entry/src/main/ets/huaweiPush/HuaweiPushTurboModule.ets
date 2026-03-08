/**
 * 华为 Push Kit — RNOH TurboModule
 * 获取推送 Token、注册通知点击回调、冷启动 pending extras。
 *
 * getToken：接入 HarmonyOS Push Kit 后取消注释下方实现，并确保 module.json5 配置 client_id
 * 冷启动：EntryAbility 将 want.parameters 写入 PushClickStore，JS 通过 getPendingNotificationExtras 拉取
 */
import { AnyThreadTurboModule } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { getAndClearPendingExtras } from './PushClickStore';

// 接入 HarmonyOS Push Kit 后取消注释：
// import { pushService } from '@kit.PushKit';

export class HuaweiPushTurboModule extends AnyThreadTurboModule {
  static readonly NAME = 'HuaweiPushModule';

  private notificationOpenedCallback: ((extras: object) => void) | null = null;

  constructor(ctx: AnyThreadTurboModuleContext) {
    super(ctx);
  }

  /**
   * 获取推送 Token
   * 当前：占位返回空。接入 @kit.PushKit 后使用 pushService.getToken()
   */
  getToken(callback: (err: string | null, token: string | null) => void): void {
    try {
      // 接入 HarmonyOS Push Kit 后替换为：
      // pushService.getToken()
      //   .then((token: string) => callback(null, token?.length ? token : null))
      //   .catch((err: Error) => callback(err?.message ?? String(err), null));
      callback(null, null);
    } catch (e) {
      callback(String(e), null);
    }
  }

  /**
   * 注册通知点击回调
   * 当前：仅存储 callback，无原生点击触发。接入 Push Kit 后需在 ExtensionAbility 中调用
   */
  addNotificationOpenedListener(callback: (extras: object) => void): void {
    this.notificationOpenedCallback = callback;
  }

  /**
   * 移除通知点击回调
   */
  removeNotificationOpenedListener(): void {
    this.notificationOpenedCallback = null;
  }

  /**
   * 供原生侧在收到通知点击时调用，将 extras 传给 JS
   */
  _onNotificationOpened(extras: object): void {
    if (this.notificationOpenedCallback) {
      try {
        this.notificationOpenedCallback(extras);
      } catch (_) {}
    }
  }

  /**
   * 冷启动时拉取并清除 pending extras（由 EntryAbility 写入）
   */
  getPendingNotificationExtras(callback: (extras: object | null) => void): void {
    try {
      const extras = getAndClearPendingExtras();
      callback(extras);
    } catch (_) {
      callback(null);
    }
  }
}
