/**
 * RNOH 鸿蒙首页：承载 RNApp，appKey 需与 entry-harmony.js 中 AppRegistry.registerComponent 一致。
 * 图标字体通过 rnInstanceConfig.fontResourceByFontFamily 注册。
 */
import {
  AnyJSBundleProvider,
  ComponentBuilderContext,
  FileJSBundleProvider,
  MetroJSBundleProvider,
  ResourceJSBundleProvider,
  RNApp,
  RNOHErrorDialog,
  RNOHLogger,
  TraceJSBundleProviderDecorator,
  RNOHCoreContext
} from '@rnoh/react-native-openharmony';
import { createRNPackages } from '../RNPackagesFactory';
import { WebView, WEB_VIEW } from '@react-native-oh-tpl/react-native-webview';
import { RNDateTimePicker, DATETIME_PICKER_VIEW_TYPE } from '@react-native-oh-tpl/datetimepicker';

@Builder
export function buildCustomRNComponent(ctx: ComponentBuilderContext) {
  if (ctx.descriptor.type === WEB_VIEW) {
    WebView({
      ctx: ctx.rnComponentContext,
      tag: ctx.descriptor.tag
    });
  } else if (ctx.descriptor.type === DATETIME_PICKER_VIEW_TYPE) {
    RNDateTimePicker({
      ctx: ctx.rnComponentContext,
      tag: ctx.descriptor.tag
    });
  }
}

const wrappedCustomRNComponentBuilder = wrapBuilder(buildCustomRNComponent)

@Entry
@Component
struct Index {
  @StorageLink('RNOHCoreContext') private rnohCoreContext: RNOHCoreContext | undefined = undefined
  @State shouldShow: boolean = false
  private logger!: RNOHLogger

  aboutToAppear(): void {
    this.logger = this.rnohCoreContext!.logger.clone("Index")
    const stopTracing = this.logger.clone("aboutToAppear").startTracing()
    this.shouldShow = true
    stopTracing()
  }

  onBackPress(): boolean | undefined {
    this.rnohCoreContext!.dispatchBackPress()
    return true
  }

  build(): void {
    Column() {
      if (this.rnohCoreContext && this.shouldShow) {
        if (this.rnohCoreContext?.isDebugModeEnabled) {
          RNOHErrorDialog({ ctx: this.rnohCoreContext })
        }
        RNApp({
          rnInstanceConfig: {
            createRNPackages,
            enableNDKTextMeasuring: true,
            enableBackgroundExecutor: false,
            enableCAPIArchitecture: true,
            fontResourceByFontFamily: {
              'FontAwesome': $rawfile('font/FontAwesome.ttf'),
              'Ionicons': $rawfile('font/Ionicons.ttf'),
              'ionicons': $rawfile('font/Ionicons.ttf'),
            },
            arkTsComponentNames: []
          },
          initialProps: {} as Record<string, string>,
          appKey: "yudao-ui-admin-app",
          wrappedCustomRNComponentBuilder: wrappedCustomRNComponentBuilder,
          onSetUp: (rnInstance) => {
            rnInstance.enableFeatureFlag("ENABLE_RN_INSTANCE_CLEAN_UP")
          },
          jsBundleProvider: new TraceJSBundleProviderDecorator(
            new AnyJSBundleProvider([
              // 设备侧访问 localhost:8888；开发机 Metro 默认 8082，须: hdc rport tcp:8888 tcp:8082（勿用 8081，见 harmony/README.md）
              new MetroJSBundleProvider('http://localhost:8888/index.bundle?platform=harmony&dev=true&minify=false'),
              new FileJSBundleProvider('/data/storage/el2/base/files/bundle.harmony.js'),
              new ResourceJSBundleProvider(this.rnohCoreContext.uiAbilityContext.resourceManager, 'hermes_bundle.hbc'),
              new ResourceJSBundleProvider(this.rnohCoreContext.uiAbilityContext.resourceManager, 'bundle.harmony.js'),
              new ResourceJSBundleProvider(this.rnohCoreContext.uiAbilityContext.resourceManager, 'index.bundle')
            ]),
            this.rnohCoreContext.logger
          ),
        })
      }
    }
    .height('100%')
    .width('100%')
  }
}
