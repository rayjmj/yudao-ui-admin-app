/**
 * LocalDbPackage — 注册 LocalDbModule 到 RNOH
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { LocalDbModule } from './LocalDbModule';

class LocalDbTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === LocalDbModule.NAME) {
      return new LocalDbModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === LocalDbModule.NAME;
  }
}

export class LocalDbPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new LocalDbTurboModuleFactory(ctx);
  }
}
