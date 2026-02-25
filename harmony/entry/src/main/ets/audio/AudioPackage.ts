/**
 * HarmonyAudioModule 的 RNPackage 注册。
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { AudioTurboModule } from './AudioTurboModule';

class AudioTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === AudioTurboModule.NAME) {
      return new AudioTurboModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === AudioTurboModule.NAME;
  }
}

export class AudioPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new AudioTurboModuleFactory(ctx);
  }
}
