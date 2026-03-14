/**
 * 发起申请页工具函数
 */
import type { FormFieldSchema } from './createConstants';

/** 将 form-create 规则解析为简单表单项（便于 RN 渲染） */
export function parseFormFields(formFields: string[] | undefined): FormFieldSchema[] {
  if (!formFields || !Array.isArray(formFields)) return [];
  const list: FormFieldSchema[] = [];
  for (const str of formFields) {
    try {
      const rule = typeof str === 'string' ? JSON.parse(str) : str;
      const field = rule.field;
      const title = rule.title ?? rule.label ?? field;
      const value = rule.value ?? '';
      const props = rule.props ?? {};
      const validate = rule.validate ?? [];
      const required = validate.some((v: { required?: boolean }) => v?.required);
      const placeholder = props.placeholder ?? '';

      let type: FormFieldSchema['type'] = 'input';
      const t = (rule.type ?? '').toLowerCase();
      if (t.includes('date') && !t.includes('time')) type = 'date';
      else if (t.includes('time') && !t.includes('date')) type = 'time';
      else if (t.includes('date') && t.includes('time')) type = 'datetime';
      else if (t.includes('select') || t.includes('picker')) {
        type = 'select';
        const opts = props.options ?? rule.options ?? [];
        const options = Array.isArray(opts)
          ? opts.map((o: { label?: string; value?: string | number }) => ({
              label: o.label ?? String(o.value ?? ''),
              value: o.value ?? o.label ?? '',
            }))
          : [];
        list.push({
          field,
          label: title,
          type: 'select',
          required: !!required,
          value: value ?? (options[0]?.value ?? ''),
          placeholder,
          options,
        });
        continue;
      } else if (t.includes('input')) {
        type = props.type === 'textarea' ? 'textarea' : 'input';
      }

      // 请假/出差等：开始、结束时间有 date 无 time 时，客户端升级为 datetime 支持半天等情况
      let effectiveType = type;
      if (type === 'date') {
        const tit = String(title).toLowerCase();
        const k = String(field).toLowerCase();
        const isStartEnd =
          tit.includes('时间') || tit.includes('开始') || tit.includes('结束') ||
          tit.includes('日期') ||
          k.includes('time') || k.includes('start') || k.includes('end') || k.includes('begin');
        if (isStartEnd) {
          effectiveType = 'datetime';
        }
      }

      list.push({
        field,
        label: title,
        type: effectiveType,
        required: !!required,
        value: typeof value === 'string' || typeof value === 'number' ? value : '',
        placeholder,
      });
    } catch {
      // 单条解析失败则跳过
    }
  }
  return list;
}

/** 字段 label 多语言兜底：若 approval.formFields.{field} 存在则用 t()，否则用后端返回值 */
export function getFieldDisplayLabel(
  t: (key: string) => string,
  field: string,
  backendLabel: string
): string {
  const key = 'approval.formFields.' + field;
  const out = t(key);
  return out !== key ? out : backendLabel;
}

/** 选项 label 多语言兜底：若 approval.formFields.{field}_{value} 存在则用 t()，否则用后端返回值 */
export function getOptionDisplayLabel(
  t: (key: string) => string,
  field: string,
  value: string | number,
  backendLabel: string
): string {
  const key = 'approval.formFields.' + field + '_' + String(value);
  const out = t(key);
  return out !== key ? out : backendLabel;
}

/** 格式化日期/时间展示：date=YYYY-MM-DD，time=HH:mm，datetime=YYYY-MM-DD HH:mm */
export function formatDateTimeDisplay(val: string, type: 'date' | 'datetime' | 'time'): string {
  if (!val) return '';
  if (type === 'time') return val;
  if (type === 'date') return val.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{1,2}/.test(val)) {
    const m = val.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{1,2})/);
    return m ? `${m[1]} ${m[2].padStart(2, '0')}:${m[3].padStart(2, '0')}` : val.slice(0, 16).replace('T', ' ');
  }
  return val.slice(0, 10);
}
