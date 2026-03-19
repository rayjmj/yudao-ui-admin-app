/**
 * RDB Context Holder — stores UIAbilityContext for RDB Store initialization.
 */
import common from '@ohos.app.ability.common';

let abilityCtx: common.UIAbilityContext | null = null;

export function setRdbAbilityContext(ctx: common.UIAbilityContext): void {
  abilityCtx = ctx;
}

export function getRdbAbilityContext(): common.UIAbilityContext | null {
  return abilityCtx;
}
