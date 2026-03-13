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
  openMeeting: (params: Record<string, unknown>) => Promise<void>;
  closeMeeting: () => Promise<void>;
  showSubWindow: (params: Record<string, unknown>) => Promise<void>;
  hideSubWindow: () => Promise<void>;
  enterPiPMode: () => Promise<boolean>;
  isPiPSupported: () => Promise<boolean>;
};

const AndroidModule = isAndroid ? (NativeModules as { MeetingModule?: MeetingModuleAndroid }).MeetingModule : null;
const HarmonyModule = isHarmony
  ? ((TurboModuleRegistry as { get?: (n: string) => unknown }).get?.('MeetingModule') ??
    (NativeModules as { MeetingModule?: MeetingModuleHarmony }).MeetingModule) as MeetingModuleHarmony | null
  : null;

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
      console.warn('[MeetingNative] startForegroundService failed:', e);
    }
  },

  /** 停止前台服务（Android） */
  async stopForegroundService(): Promise<void> {
    if (!isAndroid || !AndroidModule?.stopForegroundService) return;
    try {
      await AndroidModule.stopForegroundService();
    } catch (e) {
      console.warn('[MeetingNative] stopForegroundService failed:', e);
    }
  },

  /** 进入系统画中画（Android） */
  async enterPiPMode(): Promise<boolean> {
    if (!isAndroid || !AndroidModule?.enterPiPMode) return false;
    try {
      return await AndroidModule.enterPiPMode();
    } catch (e) {
      console.warn('[MeetingNative] enterPiPMode failed:', e);
      return false;
    }
  },

  /** 将任务带到前台（会议结束时退出系统 PiP） */
  async moveTaskToFront(): Promise<boolean> {
    if (!isAndroid || !AndroidModule?.moveTaskToFront) return false;
    try {
      return await AndroidModule.moveTaskToFront();
    } catch (e) {
      console.warn('[MeetingNative] moveTaskToFront failed:', e);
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
        return await HarmonyModule.isPiPSupported();
      } catch {
        return false;
      }
    }
    return false;
  },

  /** 鸿蒙：打开会议（SubWindow / PiPWindow） */
  async openMeeting(params: Record<string, unknown>): Promise<void> {
    if (!isHarmony || !HarmonyModule?.openMeeting) return;
    return new Promise((resolve, reject) => {
      try {
        (HarmonyModule as { openMeeting: (p: object, cb: (err: string | null) => void) => void }).openMeeting(
          params as Record<string, Object>,
          (err) => {
            if (err) reject(new Error(err));
            else resolve();
          }
        );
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
          if (err) console.warn('[MeetingNative] closeMeeting failed:', err);
          resolve();
        });
      } catch (e) {
        console.warn('[MeetingNative] closeMeeting failed:', e);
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
      console.warn('[MeetingNative] showSubWindow failed:', e);
    }
  },

  /** 鸿蒙：隐藏 SubWindow */
  async hideSubWindow(): Promise<void> {
    if (!isHarmony || !HarmonyModule?.hideSubWindow) return;
    try {
      await HarmonyModule.hideSubWindow();
    } catch (e) {
      console.warn('[MeetingNative] hideSubWindow failed:', e);
    }
  },

  /** 鸿蒙：进入系统 PiP */
  async enterHarmonyPiP(): Promise<boolean> {
    if (!isHarmony || !HarmonyModule?.enterPiPMode) return false;
    try {
      return await HarmonyModule.enterPiPMode();
    } catch (e) {
      console.warn('[MeetingNative] enterHarmonyPiP failed:', e);
      return false;
    }
  },
};
