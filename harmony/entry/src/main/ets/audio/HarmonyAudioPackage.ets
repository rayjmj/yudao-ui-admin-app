/**
 * HarmonyAudioPackage - 注册音频模块
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { HarmonyAudioModule } from './HarmonyAudioModule';

class AudioTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === HarmonyAudioModule.NAME) {
      return new HarmonyAudioModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === HarmonyAudioModule.NAME;
  }
}

export class HarmonyAudioPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new AudioTurboModuleFactory(ctx);
  }
}
