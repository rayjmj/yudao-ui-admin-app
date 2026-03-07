/**
 * BPM 流程实例接口（与 Web 端共用，多端数据打通）
 * 请求参数严格对齐后端 BpmProcessInstancePageReqVO / PageParam
 */
import { get, post, delWithBody } from '@/src/services/api';

export type ProcessInstanceMyItem = {
  id: string;
  name: string;
  processDefinitionId: string;
  category: string;
  status: number;
  result?: number;
  startUserId?: string;
  startUser?: { nickname: string; avatar?: string };
  /** 创建/提交时间（后端 my-page 已返回；若未返回则用 startTime 兜底） */
  createTime?: string;
  /** 发起时间，与 createTime 一致，后端可能只返回其一 */
  startTime?: string;
  endTime?: string;
  summary?: string;
};

export type PageResult<T> = { list: T[]; total: number };

/** 后端 BpmProcessInstancePageReqVO.createTime 绑定：createTime[0]、createTime[1]，格式 yyyy-MM-dd HH:mm:ss */
function toCreateTimeQuery(
  createTime: string[] | undefined | null
): { 'createTime[0]'?: string; 'createTime[1]'?: string } {
  if (!createTime || !Array.isArray(createTime) || createTime.length < 2) return {};
  const [a, b] = createTime;
  const start = (a ?? '').trim();
  const end = (b ?? '').trim();
  if (!start || !end) return {};
  const fmt = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s} 00:00:00` : s);
  const fmtEnd = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s} 23:59:59` : s);
  return { 'createTime[0]': fmt(start), 'createTime[1]': fmtEnd(end) };
}

/**
 * 我的流程分页（已提交 Tab 使用）
 * 接口：GET /bpm/process-instance/my-page
 * 入参与 Web 端（Vue queryParams + qs 序列化）及后端 BpmProcessInstancePageReqVO 一致：
 * pageNo, pageSize, name?, processDefinitionKey?, status?, category?, createTime[0]/[1], startUserId?（发起人，支持按人名搜索）
 */
export function getProcessInstanceMyPage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  status?: number;
  processDefinitionKey?: string;
  createTime?: string[] | null;
  /** 发起人用户 ID，用于按人名搜索 */
  startUserId?: number;
}): Promise<PageResult<ProcessInstanceMyItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name != null && String(params.name).trim() !== '') q.name = String(params.name).trim();
  if (params.category != null && String(params.category).trim() !== '') q.category = String(params.category);
  if (params.status !== undefined && params.status !== null) q.status = params.status;
  if (params.processDefinitionKey != null && String(params.processDefinitionKey).trim() !== '')
    q.processDefinitionKey = String(params.processDefinitionKey);
  if (params.startUserId != null) q.startUserId = params.startUserId;
  Object.assign(q, toCreateTimeQuery(params.createTime ?? undefined));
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
  /** 当前待办任务；buttonsSetting 由 Web 端流程节点「操作按钮设置」下发的配置，控制拒绝/抄送/转办/委派/加签/退回等是否显示及显示名称 */
  todoTask?: {
    id: string;
    name: string;
    /**
     * 操作按钮配置，支持两种格式：
     * 1）yudao-cloud 后端格式：key 为数字字符串 "1"～"7"（1=通过 2=拒绝 3=抄送 4=转办 5=委派 6=加签 7=退回），value 为 { displayName?, enable? }
     * 2）App 扩展格式：key 为 reject/copy/transfer/delegate/sign/return，value 为 { enabled?, label? }；或数组形式
     */
    buttonsSetting?:
      | Record<string, { enabled?: boolean; label?: string; displayName?: string; enable?: boolean }>
      | Array<{ key: string; enabled?: boolean; label?: string }>;
  };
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

/** 发起流程（创建流程实例）。name 为流程实例标题，建议传「发起人昵称的流程定义名称」以便列表展示 */
export function createProcessInstance(data: {
  processDefinitionId: string;
  variables: Record<string, unknown>;
  startUserSelectAssignees?: Record<string, number[]>;
  name?: string;
}): Promise<unknown> {
  return post<unknown>('/bpm/process-instance/create', data);
}

/** 发起人取消流程（仅审批中且当前用户为发起人时可调用） */
export function cancelProcessInstanceByStartUser(
  processInstanceId: string,
  reason: string
): Promise<unknown> {
  return delWithBody<unknown>('/bpm/process-instance/cancel-by-start-user', {
    id: processInstanceId,
    reason,
  });
}
