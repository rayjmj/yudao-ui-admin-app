/**
 * HuaweiPushModule 的 RNPackage 注册
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { HuaweiPushTurboModule } from './HuaweiPushTurboModule';

class HuaweiPushTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === HuaweiPushTurboModule.NAME) {
      return new HuaweiPushTurboModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === HuaweiPushTurboModule.NAME;
  }
}

export class HuaweiPushPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new HuaweiPushTurboModuleFactory(ctx);
  }
}
