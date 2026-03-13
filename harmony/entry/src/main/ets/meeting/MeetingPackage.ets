/**
 * MeetingModule 的 RNPackage 注册
 */
import { RNPackage, AnyThreadTurboModuleFactory } from '@rnoh/react-native-openharmony/ts';
import type { AnyThreadTurboModule, AnyThreadTurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { MeetingTurboModule } from './MeetingTurboModule';

class MeetingTurboModuleFactory extends AnyThreadTurboModuleFactory {
  createTurboModule(name: string): AnyThreadTurboModule | null {
    if (name === MeetingTurboModule.NAME) {
      return new MeetingTurboModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === MeetingTurboModule.NAME;
  }
}

export class MeetingPackage extends RNPackage {
  createAnyThreadTurboModuleFactory(ctx: AnyThreadTurboModuleContext): AnyThreadTurboModuleFactory {
    return new MeetingTurboModuleFactory(ctx);
  }
}
