/**
 * BPM 流程实例接口（与 Web 端共用，多端数据打通）
 */
import { get, post } from '@/src/services/api';

export type ProcessInstanceMyItem = {
  id: string;
  name: string;
  processDefinitionId: string;
  category: string;
  status: number;
  result?: number;
  startUserId?: string;
  startUser?: { nickname: string; avatar?: string };
  createTime: string;
  endTime?: string;
  summary?: string;
};

export type PageResult<T> = { list: T[]; total: number };

export function getProcessInstanceMyPage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  status?: number;
  processDefinitionKey?: string;
  createTime?: string[];
}): Promise<PageResult<ProcessInstanceMyItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name) q.name = params.name;
  if (params.category) q.category = params.category;
  if (params.status !== undefined) q.status = params.status;
  if (params.processDefinitionKey) q.processDefinitionKey = params.processDefinitionKey;
  return get<PageResult<ProcessInstanceMyItem>>('/bpm/process-instance/my-page', q);
}

/** 活动节点（与 Web 端 ApprovalNodeInfo 对齐，用于审批详情时间线）。nodeType: 1=结束 10=发起人 11=审批人 13=办理人 等 */
export type ApprovalDetailActivityNode = {
  id: string | number;
  name: string;
  /** 节点类型：1=结束 10=发起人 11=审批人 13=办理人 等，与 Web NodeType 一致 */
  nodeType?: number;
  /** 任务状态：-1=未开始 0=待审批 1=审批中 2=通过 3=不通过 等 */
  status?: number;
  startTime?: string;
  endTime?: string;
  /** 候选人策略，35=发起人自选，参见 BpmTaskCandidateStrategyEnum */
  candidateStrategy?: number;
  tasks?: Array<{ id: number; assigneeUser?: { nickname: string }; status: number; reason?: string }>;
};

export type ApprovalDetail = {
  processInstance?: {
    id: string;
    name: string;
    status: number;
    startUser?: { id: number; nickname: string; avatar?: string };
    startTime?: string;
    formVariables?: Record<string, unknown>;
    businessKey?: string;
  };
  processDefinition?: {
    id: string;
    name: string;
    formType?: number;
    formConf?: string;
    formFields?: unknown[];
  };
  formFieldsPermission?: Record<string, number>;
  activityNodes?: ApprovalDetailActivityNode[];
  todoTask?: { id: string; name: string };
};

/** 发起人自选策略（流程设计器里「规则类型」= 发起人自选时，需从通讯录选审批人） */
export const BPM_CANDIDATE_STRATEGY_START_USER_SELECT = 35;

export function getApprovalDetail(params: {
  processInstanceId?: string;
  processDefinitionId?: string;
  processVariables?: Record<string, unknown>;
  taskId?: string;
  activityId?: string;
}): Promise<ApprovalDetail> {
  const q: Record<string, string | number | object> = {};
  if (params.processInstanceId) q.processInstanceId = params.processInstanceId;
  if (params.processDefinitionId) q.processDefinitionId = params.processDefinitionId;
  if (params.processVariables && Object.keys(params.processVariables).length > 0) {
    q.processVariablesStr = JSON.stringify(params.processVariables);
  }
  if (params.taskId) q.taskId = params.taskId;
  if (params.activityId) q.activityId = params.activityId;
  return get<ApprovalDetail>('/bpm/process-instance/get-approval-detail', q as Record<string, string | number>);
}

/** 发起流程（创建流程实例） */
export function createProcessInstance(data: {
  processDefinitionId: string;
  variables: Record<string, unknown>;
  startUserSelectAssignees?: Record<string, number[]>;
}): Promise<unknown> {
  return post<unknown>('/bpm/process-instance/create', data);
}
