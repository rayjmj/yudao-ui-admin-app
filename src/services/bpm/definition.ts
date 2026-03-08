/**
 * BPM 流程定义（发起申请时用，与 Web 端一致）
 */
import { get } from '@/src/services/api';

export type ProcessDefinitionSimple = {
  id: string;
  name: string;
  key: string;
};

export type ProcessDefinitionItem = {
  id: string;
  name: string;
  key: string;
  category: string;
  icon?: string;
  description?: string;
  suspensionState?: number;
  /** 分类名称，后端 list 返回 */
  categoryName?: string;
  /** 流程定义详情，后端 list 返回，含 Flowable 的 processDefinitionId */
  processDefinition?: { id: string; name?: string; key?: string };
};

/** 统一转为数组：兼容 data 为 [] 或 { list/records }（yudao 各端返回格式一致化） */
function toArray<T>(x: T[] | { list?: T[]; records?: T[] } | null | undefined): T[] {
  if (Array.isArray(x)) return x;
  if (x && typeof x === 'object') {
    if (Array.isArray((x as { list?: T[] }).list)) return (x as { list: T[] }).list;
    if (Array.isArray((x as { records?: T[] }).records)) return (x as { records: T[] }).records;
  }
  return [];
}

/** 获取流程定义精简列表（用于筛选下拉） */
export async function getSimpleProcessDefinitionList(): Promise<ProcessDefinitionSimple[]> {
  const res = await get<ProcessDefinitionSimple[] | { list?: ProcessDefinitionSimple[]; records?: ProcessDefinitionSimple[] }>(
    '/bpm/process-definition/simple-list'
  );
  return toArray(res);
}

/** 获取流程定义列表（带 category、icon 等，用于发起申请宫格；传 lang 时后端返回多语言 formFields） */
export async function getProcessDefinitionList(params?: {
  suspensionState?: number;
  lang?: string;
}): Promise<ProcessDefinitionItem[]> {
  const q: Record<string, string | number | undefined> = {};
  if (params?.suspensionState !== undefined) q.suspensionState = params.suspensionState;
  if (params?.lang) q.lang = params.lang;
  const res = await get<ProcessDefinitionItem[] | { list?: ProcessDefinitionItem[]; records?: ProcessDefinitionItem[] }>(
    '/bpm/process-definition/list',
    q
  );
  return toArray(res);
}

/** 流程定义详情（含表单配置，用于动态渲染发起表单） */
export type ProcessDefinitionDetail = {
  id: string;
  name: string;
  key: string;
  category?: string;
  formType?: number;
  formConf?: string;
  formFields?: string[];
  formCustomCreatePath?: string;
  formCustomViewPath?: string;
};

/** 获取流程定义详情（支持按 id 或 key 查询，返回 formConf/formFields；传 lang 时后端按多语言解析 formFields） */
export function getProcessDefinition(params: {
  id?: string;
  key?: string;
  lang?: string;
}): Promise<ProcessDefinitionDetail | null> {
  const q: Record<string, string | number | undefined> = {};
  if (params.id) q.id = params.id;
  if (params.key) q.key = params.key;
  if (params.lang) q.lang = params.lang;
  if (!q.id && !q.key) return Promise.resolve(null);
  return get<ProcessDefinitionDetail>('/bpm/process-definition/get', q);
}
