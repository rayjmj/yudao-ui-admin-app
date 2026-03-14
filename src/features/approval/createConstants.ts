/**
 * 发起申请页常量与类型
 */

export type FormFieldSchema = {
  field: string;
  label: string;
  type: 'input' | 'textarea' | 'date' | 'datetime' | 'time' | 'select';
  required?: boolean;
  value?: string | number;
  placeholder?: string;
  options?: { label: string; value: string | number }[];
};

/** 流程表单类型：10 表示流程表单（动态表单） */
export const BPM_MODEL_FORM_TYPE_NORMAL = 10;
