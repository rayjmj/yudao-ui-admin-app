/**
 * RNOH 鸿蒙入口 Ability：继承 RNAbility，指定首页为 pages/Index
 * 重写 onCreate/onNewWant 以接收推送点击冷启动时的 want.parameters
 */
import { Want, AbilityConstant } from '@kit.AbilityKit';
import { RNAbility } from '@rnoh/react-native-openharmony';
import { setPendingExtras } from '../huaweiPush/PushClickStore';
import { setRdbAbilityContext } from '../rdb/RdbContextHolder';

const PUSH_CLICK_ACTION = 'com.yudao.app.push.click';

function toRecord(params: Record<string, Object> | undefined): Record<string, Object> | null {
  if (!params || Object.keys(params).length === 0) return null;
  const out: Record<string, Object> = {};
  for (const k of Object.keys(params)) {
    const v = params[k];
    if (v !== undefined && v !== null) out[k] = v as Object;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export default class EntryAbility extends RNAbility {
  getPagePath(): string {
    return 'pages/Index';
  }

  override onCreate(want: Want): void {
    setRdbAbilityContext(this.context);
    super.onCreate(want);
    if (want.action === PUSH_CLICK_ACTION) {
      const params = toRecord(want.parameters as Record<string, Object>);
      if (params) setPendingExtras(params);
    }
  }

  override onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    super.onNewWant(want, launchParam);
    if (want.action === PUSH_CLICK_ACTION) {
      const params = toRecord(want.parameters as Record<string, Object>);
      if (params) setPendingExtras(params);
    }
  }
}
