/**
 * MeetingModule TurboModule 规范 — 供 RNOH Codegen 生成 C++ 桥接
 * 鸿蒙端实现：harmony/entry/src/main/ets/meeting/MeetingTurboModule.ets
 */
import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native/Libraries/TurboModule/RCTExport';

export interface Spec extends TurboModule {
  openMeeting(params: Record<string, unknown>, callback: (err: string | null) => void): void;
  closeMeeting(callback: (err: string | null) => void): void;
  showSubWindow(params: Record<string, unknown>, callback: (err: string | null) => void): void;
  hideSubWindow(callback: (err: string | null) => void): void;
  enterPiPMode(callback: (err: string | null, success: boolean) => void): void;
  isPiPSupported(callback: (supported: boolean) => void): void;
}

export default TurboModuleRegistry.get<Spec>('MeetingModule') as Spec | null;
