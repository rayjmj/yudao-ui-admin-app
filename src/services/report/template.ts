import { get } from '@/src/services/api';

/** 模板字段定义 */
export interface TemplateField {
  key: string;
  label: string;
  type: string; // textarea / text / number / images / date
  required?: boolean;
  placeholder?: string;
  unit?: string;
  maxCount?: number;
}

/** 汇报模板 VO */
export interface ReportTemplateVO {
  id: number;
  name: string;
  type: number;
  icon?: string;
  description?: string;
  fields: TemplateField[];
  defaultReceiverIds?: number[];
  remindEnabled?: boolean;
  remindTime?: string;
  status: number;
  sort: number;
}

/** 获取启用的模板列表 */
export async function getTemplateSimpleList(): Promise<ReportTemplateVO[]> {
  return await get<ReportTemplateVO[]>('/bpm/report-template/simple-list');
}

/** 获取模板详情 */
export async function getTemplate(id: number): Promise<ReportTemplateVO> {
  return await get<ReportTemplateVO>(`/bpm/report-template/get?id=${id}`);
}
