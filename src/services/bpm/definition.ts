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
};

/** 获取流程定义精简列表（用于筛选下拉） */
export function getSimpleProcessDefinitionList(): Promise<ProcessDefinitionSimple[]> {
  return get<ProcessDefinitionSimple[]>('/bpm/process-definition/simple-list');
}

/** 获取流程定义列表（带 category、icon 等，用于发起申请宫格） */
export function getProcessDefinitionList(params?: {
  suspensionState?: number;
}): Promise<ProcessDefinitionItem[]> {
  const q: Record<string, string | number | undefined> = {};
  if (params?.suspensionState !== undefined) q.suspensionState = params.suspensionState;
  return get<ProcessDefinitionItem[]>('/bpm/process-definition/list', q);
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

/** 获取流程定义详情（支持按 id 或 key 查询，返回 formConf/formFields 用于动态表单） */
export function getProcessDefinition(params: {
  id?: string;
  key?: string;
}): Promise<ProcessDefinitionDetail | null> {
  const q: Record<string, string> = {};
  if (params.id) q.id = params.id;
  if (params.key) q.key = params.key;
  if (!q.id && !q.key) return Promise.resolve(null);
  return get<ProcessDefinitionDetail>('/bpm/process-definition/get', q as Record<string, string | number | undefined>);
}
