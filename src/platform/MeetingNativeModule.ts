/**
 * MeetingNativeModule — 会议原生能力桥接
 * Android: 前台服务、系统 PiP
 * Harmony: MeetingTurboModule (SubWindow / PiPWindow)
 */
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

const isAndroid = Platform.OS === 'android';
const isHarmony = (Platform.OS as string) === 'harmony';

type MeetingModuleAndroid = {
  startForegroundService: (title: string, meetingId: number) => Promise<void>;
  stopForegroundService: () => Promise<void>;
  enterPiPMode: () => Promise<boolean>;
  isPiPSupported: () => Promise<boolean>;
  moveTaskToFront: () => Promise<boolean>;
};

type MeetingModuleHarmony = {
  openMeeting: (params: Record<string, unknown>, callback: (err: string | null) => void) => void;
  closeMeeting: (callback: (err: string | null) => void) => void;
  showSubWindow?: (params: Record<string, unknown>) => Promise<void>;
  hideSubWindow?: () => Promise<void>;
  enterPiPMode?: () => Promise<boolean>;
  isPiPSupported?: (callback: (supported: boolean) => void) => void;
};

const AndroidModule = isAndroid ? (NativeModules as { MeetingModule?: MeetingModuleAndroid }).MeetingModule : null;

// 鸿蒙 MeetingModule：优先 TurboModuleRegistry（RNOH ArkTS 模块），其次 NativeModules
function getHarmonyMeetingModule(): MeetingModuleHarmony | null {
  if (!isHarmony) return null;
  try {
    const fromRegistry = (TurboModuleRegistry as { get?: (n: string) => unknown }).get?.('MeetingModule');
    if (fromRegistry && typeof (fromRegistry as MeetingModuleHarmony).openMeeting === 'function') {
      return fromRegistry as MeetingModuleHarmony;
    }
    const fromNative = (NativeModules as { MeetingModule?: MeetingModuleHarmony }).MeetingModule;
    return fromNative && typeof fromNative.openMeeting === 'function' ? fromNative : null;
  } catch {
    return null;
  }
}
const HarmonyModule = getHarmonyMeetingModule();

export const MeetingNative = {
  /** 请求通知权限（Android 13+），会议开始前调用 */
  async requestNotificationPermission(): Promise<boolean> {
    if (!isAndroid || !AndroidModule) return true;
    try {
      const mod = AndroidModule as { requestNotificationPermission?: () => Promise<boolean> };
      if (mod.requestNotificationPermission) {
        return await mod.requestNotificationPermission();
      }
    } catch {
      // ignore
    }
    return true;
  },

  /** 启动前台服务（Android），会议进行中保活 */
  async startForegroundService(title: string, meetingId: number): Promise<void> {
    if (!isAndroid || !AndroidModule?.startForegroundService) return;
    try {
      await AndroidModule.startForegroundService(title, meetingId);
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] startForegroundService failed:', e);
    }
  },

  /** 停止前台服务（Android） */
  async stopForegroundService(): Promise<void> {
    if (!isAndroid || !AndroidModule?.stopForegroundService) return;
    try {
      await AndroidModule.stopForegroundService();
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] stopForegroundService failed:', e);
    }
  },

  /** 进入系统画中画（Android） */
  async enterPiPMode(): Promise<boolean> {
    if (!isAndroid || !AndroidModule?.enterPiPMode) return false;
    try {
      return await AndroidModule.enterPiPMode();
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] enterPiPMode failed:', e);
      return false;
    }
  },

  /** 将任务带到前台（会议结束时退出系统 PiP） */
  async moveTaskToFront(): Promise<boolean> {
    if (!isAndroid || !AndroidModule?.moveTaskToFront) return false;
    try {
      return await AndroidModule.moveTaskToFront();
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] moveTaskToFront failed:', e);
      return false;
    }
  },

  /** 是否支持系统 PiP */
  async isPiPSupported(): Promise<boolean> {
    if (isAndroid && AndroidModule?.isPiPSupported) {
      try {
        return await AndroidModule.isPiPSupported();
      } catch {
        return false;
      }
    }
    if (isHarmony && HarmonyModule?.isPiPSupported) {
      try {
        return await new Promise<boolean>((resolve) => {
          HarmonyModule.isPiPSupported!((supported) => resolve(supported));
        });
      } catch {
        return false;
      }
    }
    return false;
  },

  /** 鸿蒙：打开会议（SubWindow / PiPWindow） */
  async openMeeting(params: Record<string, unknown>): Promise<void> {
    if (!isHarmony) return;
    if (!HarmonyModule?.openMeeting) {
      return Promise.reject(new Error('MeetingModule not available on Harmony'));
    }
    return new Promise((resolve, reject) => {
      try {
        HarmonyModule.openMeeting(params as Record<string, Object>, (err) => {
          if (err) reject(new Error(err));
          else resolve();
        });
      } catch (e) {
        reject(e);
      }
    });
  },

  /** 鸿蒙：关闭会议窗口 */
  async closeMeeting(): Promise<void> {
    if (!isHarmony || !HarmonyModule?.closeMeeting) return;
    return new Promise((resolve) => {
      try {
        (HarmonyModule as { closeMeeting: (cb: (err: string | null) => void) => void }).closeMeeting((err) => {
          if (err && __DEV__) console.warn('[MeetingNative] closeMeeting failed:', err);
          resolve();
        });
      } catch (e) {
        if (__DEV__) console.warn('[MeetingNative] closeMeeting failed:', e);
        resolve();
      }
    });
  },

  /** 鸿蒙：显示 SubWindow 小窗 */
  async showSubWindow(params: Record<string, unknown>): Promise<void> {
    if (!isHarmony || !HarmonyModule?.showSubWindow) return;
    try {
      await HarmonyModule.showSubWindow(params);
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] showSubWindow failed:', e);
    }
  },

  /** 鸿蒙：隐藏 SubWindow */
  async hideSubWindow(): Promise<void> {
    if (!isHarmony || !HarmonyModule?.hideSubWindow) return;
    try {
      await HarmonyModule.hideSubWindow();
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] hideSubWindow failed:', e);
    }
  },

  /** 鸿蒙：进入系统 PiP */
  async enterHarmonyPiP(): Promise<boolean> {
    if (!isHarmony || !HarmonyModule?.enterPiPMode) return false;
    try {
      return await HarmonyModule.enterPiPMode();
    } catch (e) {
      if (__DEV__) console.warn('[MeetingNative] enterHarmonyPiP failed:', e);
      return false;
    }
  },
};
