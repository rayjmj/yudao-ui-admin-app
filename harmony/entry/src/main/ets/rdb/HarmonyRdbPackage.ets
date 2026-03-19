/**
 * HarmonyRdbPackage — registers HarmonyRdbModule as ArkTS TurboModule
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { HarmonyRdbModule } from './HarmonyRdbModule';

class RdbTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === HarmonyRdbModule.NAME) return new HarmonyRdbModule(this.ctx);
    return null;
  }
  hasTurboModule(name: string): boolean {
    return name === HarmonyRdbModule.NAME;
  }
}

export class HarmonyRdbPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new RdbTurboModuleFactory(ctx);
  }
}
