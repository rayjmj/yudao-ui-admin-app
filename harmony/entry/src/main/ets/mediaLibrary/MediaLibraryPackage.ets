/**
 * MediaLibrary 的 RNPackage 注册
 * 模块名 'RNMediaLibrary' 与 JS 侧 TurboModuleRegistry.get('RNMediaLibrary') 对应。
 */
import { RNPackage, TurboModulesFactory } from '@rnoh/react-native-openharmony/ts';
import type { TurboModule, TurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { MediaLibraryTurboModule } from './MediaLibraryTurboModule';

class MediaLibraryTurboModuleFactory extends TurboModulesFactory {
  createTurboModule(name: string): TurboModule | null {
    if (name === MediaLibraryTurboModule.NAME) {
      return new MediaLibraryTurboModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === MediaLibraryTurboModule.NAME;
  }
}

export class MediaLibraryPackage extends RNPackage {
  createTurboModulesFactory(ctx: TurboModuleContext): TurboModulesFactory {
    return new MediaLibraryTurboModuleFactory(ctx);
  }
}
