/**
 * DocumentPicker 的 RNPackage 注册
 * 模块名 'RNDocumentPicker' 与 JS 侧 TurboModuleRegistry.getEnforcing('RNDocumentPicker') 对应。
 */
import { RNPackage, TurboModulesFactory } from '@rnoh/react-native-openharmony/ts';
import type { TurboModule, TurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import { DocumentPickerTurboModule } from './DocumentPickerTurboModule';

class DocumentPickerTurboModuleFactory extends TurboModulesFactory {
  createTurboModule(name: string): TurboModule | null {
    if (name === DocumentPickerTurboModule.NAME) {
      return new DocumentPickerTurboModule(this.ctx);
    }
    return null;
  }

  hasTurboModule(name: string): boolean {
    return name === DocumentPickerTurboModule.NAME;
  }
}

export class DocumentPickerPackage extends RNPackage {
  createTurboModulesFactory(ctx: TurboModuleContext): TurboModulesFactory {
    return new DocumentPickerTurboModuleFactory(ctx);
  }
}
