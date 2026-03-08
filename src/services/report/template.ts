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

/** 获取启用的模板列表（传 lang 时后端按语言返回模板名称等，与审批模块一致） */
export async function getTemplateSimpleList(params?: { lang?: string }): Promise<ReportTemplateVO[]> {
  const q = params?.lang ? `?lang=${encodeURIComponent(params.lang)}` : '';
  return await get<ReportTemplateVO[]>(`/bpm/report-template/simple-list${q}`);
}

/** 获取模板详情（传 lang 时后端按语言返回模板名、字段 label/placeholder，与审批模块一致） */
export async function getTemplate(id: number, params?: { lang?: string }): Promise<ReportTemplateVO> {
  const q = new URLSearchParams({ id: String(id) });
  if (params?.lang) q.set('lang', params.lang);
  return await get<ReportTemplateVO>(`/bpm/report-template/get?${q.toString()}`);
}
