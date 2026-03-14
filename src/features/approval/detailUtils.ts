/**
 * 审批详情页工具函数
 */
import type { ApprovalDetail } from '@/src/services/bpm/processInstance';
import {
  NODE_TYPE,
  FORM_FIELD_I18N_KEYS,
  FORM_FIELD_ORDER,
  MORE_OPERATION_DEFAULTS,
  MORE_OPERATION_ORDER,
  BACKEND_BUTTON_ID_TO_APP_KEY,
} from './detailConstants';

export function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => (n < 10 ? '0' + n : String(n));
  return (
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1) +
    '-' +
    pad(d.getDate()) +
    ' ' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes())
  );
}

/** 根据 name 推断 nodeType（后端未返回时） */
export function inferNodeType(node: { name?: string; nodeType?: number }): number {
  if (node.nodeType != null) return node.nodeType;
  const n = (node.name ?? '').trim();
  if (/结束|End/.test(n)) return NODE_TYPE.END;
  if (/发起人|发起/.test(n)) return NODE_TYPE.START_USER;
  if (/审批|办理/.test(n)) return NODE_TYPE.USER_TASK;
  return NODE_TYPE.USER_TASK;
}

/** 节点显示名：发起人/审批/结束 使用多语言文案（由调用方 t 提供） */
export function getNodeDisplayName(
  name?: string,
  labels?: { approver?: string; initiator?: string; end?: string }
): string {
  const n = (name ?? '').trim();
  if (n === '审批') return labels?.approver ?? n;
  if (n === '发起人' || /^发起/.test(n)) return labels?.initiator ?? n;
  if (n === '结束' || /^结束$/i.test(n) || n === 'End') return labels?.end ?? n;
  return n;
}

/** 取节点时间文案：发起人显示发起时间(startTime)，审批人等显示 endTime/startTime */
export function getNodeTimeText(node: {
  startTime?: string;
  endTime?: string;
  name?: string;
}): string {
  const name = node.name ?? '';
  if (name === '发起人') return node.startTime ? formatTime(node.startTime) : '';
  if (name === '结束' || /^结束$/i.test(name) || name === 'End') return '';
  if (node.endTime) return formatTime(node.endTime);
  if (node.startTime) return formatTime(node.startTime);
  return '';
}

/** 展示所有节点（含发起人、审批、结束），结束节点用于显示流程状态 */
export function getDisplayNodes<T extends { name?: string }>(nodes: T[]): T[] {
  return nodes ?? [];
}

function isBackendButtonsFormat(buttonsSetting: Record<string, unknown>): boolean {
  const keys = Object.keys(buttonsSetting);
  if (keys.length === 0) return false;
  return keys.every((k) => /^\d+$/.test(k));
}

/** 根据 Web 端下发的 buttonsSetting 生成更多菜单中的操作项；getLabel(labelKey) 用于默认文案 */
export function buildMoreOperationItems(
  buttonsSetting: NonNullable<ApprovalDetail['todoTask']>['buttonsSetting'],
  getLabel: (labelKey: string) => string
): Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> {
  const defaultLabel = (key: keyof typeof MORE_OPERATION_DEFAULTS) =>
    getLabel(MORE_OPERATION_DEFAULTS[key].labelKey);
  if (!buttonsSetting) {
    return MORE_OPERATION_ORDER.map((key) => ({
      key,
      label: defaultLabel(key),
      icon: MORE_OPERATION_DEFAULTS[key].icon,
    }));
  }
  if (Array.isArray(buttonsSetting)) {
    return buttonsSetting
      .filter((item) => item.enabled !== false)
      .map((item) => {
        const key = item.key as keyof typeof MORE_OPERATION_DEFAULTS;
        const def = MORE_OPERATION_DEFAULTS[key];
        return def ? { key, label: item.label ?? defaultLabel(key), icon: def.icon } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x != null);
  }
  if (isBackendButtonsFormat(buttonsSetting as Record<string, unknown>)) {
    const out: Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> = [];
    for (const idStr of Object.keys(buttonsSetting).sort((a, b) => Number(a) - Number(b))) {
      const id = Number(idStr);
      const appKey = BACKEND_BUTTON_ID_TO_APP_KEY[id];
      if (appKey == null) continue;
      const conf = buttonsSetting[idStr] as { displayName?: string; enable?: boolean };
      if (conf && conf.enable === false) continue;
      const def = MORE_OPERATION_DEFAULTS[appKey];
      if (def)
        out.push({
          key: appKey,
          label: conf?.displayName ?? defaultLabel(appKey),
          icon: def.icon,
        });
    }
    return out.length > 0
      ? out
      : MORE_OPERATION_ORDER.map((key) => ({
          key,
          label: defaultLabel(key),
          icon: MORE_OPERATION_DEFAULTS[key].icon,
        }));
  }
  const out: Array<{ key: keyof typeof MORE_OPERATION_DEFAULTS; label: string; icon: string }> = [];
  for (const key of MORE_OPERATION_ORDER) {
    const conf = buttonsSetting[key] as { enabled?: boolean; label?: string } | undefined;
    if (conf && conf.enabled === false) continue;
    const def = MORE_OPERATION_DEFAULTS[key];
    if (def) out.push({ key, label: conf?.label ?? defaultLabel(key), icon: def.icon });
  }
  return out;
}

// 是否为流程引擎内部变量（不展示）
function isInternalFormKey(key: string): boolean {
  if (!key || key.startsWith('_') || key.startsWith('P_') || key.startsWith('T_')) return true;
  const upper = key.toUpperCase();
  if (
    upper.includes('PROCESS_') ||
    upper.includes('FLOWABLE') ||
    upper.includes('EXPRESSION')
  )
    return true;
  if (
    upper.includes('ASSIGNEE') ||
    upper.includes('USER_SELECT') ||
    upper.includes('ENABLED')
  )
    return true;
  return false;
}

function formatFormValue(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}(T|\s)/.test(s)) return formatTime(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; // 日期
  return s;
}

/** 从 formVariables 中筛出可展示的、带标签的核心项，按 FORM_FIELD_ORDER 顺序；getLabel(key) 用于 i18n；返回 key 便于选项值多语言（approval.formFields.{key}_{value}） */
export function getDisplayFormItems(
  formVariables: Record<string, unknown>,
  getLabel: (i18nKey: string) => string
): Array<{ label: string; value: string; key: string }> {
  const items: Array<{ label: string; value: string; key: string }> = [];
  const seen = new Set<string>();
  for (const key of FORM_FIELD_ORDER) {
    if (seen.has(key)) continue;
    if (!(key in (formVariables ?? {}))) continue;
    if (isInternalFormKey(key)) continue;
    const i18nKey = FORM_FIELD_I18N_KEYS[key];
    if (!i18nKey) continue;
    const value = formatFormValue(formVariables[key]);
    if (value === '') continue;
    seen.add(key);
    items.push({ label: getLabel(i18nKey), value, key });
  }
  for (const [key, val] of Object.entries(formVariables ?? {})) {
    if (seen.has(key)) continue;
    if (isInternalFormKey(key)) continue;
    const i18nKey = FORM_FIELD_I18N_KEYS[key];
    if (!i18nKey) continue;
    const value = formatFormValue(val);
    if (value === '') continue;
    items.push({ label: getLabel(i18nKey), value, key });
  }
  return items;
}
