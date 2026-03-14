/**
 * 写汇报页工具函数
 */
import type { ReportTemplateVO, TemplateField } from '@/src/services/report/template';

/** 从 i18n.language 提取 zh/ja/en */
export function getLang(language?: string): string | undefined {
  if (!language) return undefined;
  if (language.startsWith('zh')) return 'zh';
  if (language.startsWith('ja')) return 'ja';
  if (language.startsWith('en')) return 'en';
  return undefined;
}

/** 根据模板字段初始化表单值 */
export function initFormValues(fields: TemplateField[]): Record<string, any> {
  const initValues: Record<string, any> = {};
  (fields || []).forEach((field) => {
    if (field.type === 'number') {
      initValues[field.key] = '';
    } else if (field.type === 'images') {
      initValues[field.key] = [];
    } else {
      initValues[field.key] = '';
    }
  });
  return initValues;
}

/** 构建提交用的 content 对象 */
export function buildContentForSubmit(
  formValues: Record<string, any>,
  template: ReportTemplateVO
): Record<string, any> {
  const content: Record<string, any> = {};
  for (const [key, val] of Object.entries(formValues)) {
    const field = template?.fields.find((f) => f.key === key);
    if (field?.type === 'number' && val !== '') {
      content[key] = Number(val);
    } else {
      content[key] = val;
    }
  }
  return content;
}
