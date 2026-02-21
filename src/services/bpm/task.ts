/**
 * BPM 任务接口（与 Web 端 yudao-ui-admin-vue3 共用同一后端）
 * 请求参数严格对齐后端 BpmTaskPageReqVO / PageParam
 */
import { get, put, delWithBody } from '@/src/services/api';

export type TaskTodoItem = {
  id: string;
  name: string;
  createTime: string;
  processInstanceId: string;
  processInstance: {
    id: string;
    name: string;
    processDefinitionKey?: string;
    summary?: { key: string; value: string }[];
    startUser?: { nickname: string; avatar?: string };
    createTime: string;
  };
};

/** 已办任务：后端 BpmTaskRespVO 返回 status（2=审批通过 3=审批不通过），与 BpmTaskStatusEnum 一致；部分接口可能用 result 表示 1=通过 2=拒绝 */
export type TaskDoneItem = TaskTodoItem & {
  /** 任务状态：2=审批通过 3=审批不通过，参见 BpmTaskStatusEnum */
  status?: number;
  /** 审批结果：1=通过 2=拒绝（若后端未返回则用 status 推导：status 2 -> 通过，3 -> 拒绝） */
  result?: number;
};

export type PageResult<T> = { list: T[]; total: number };

/** 后端 BpmTaskPageReqVO.createTime 绑定：createTime[0]、createTime[1]，格式 yyyy-MM-dd HH:mm:ss */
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
 * 待办分页（我审批的 - 待办）
 * 接口：GET /bpm/task/todo-page
 * 入参与后端 BpmTaskPageReqVO 一致
 */
export function getTaskTodoPage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  processDefinitionKey?: string;
  createTime?: string[] | null;
  startUserId?: number;
}): Promise<PageResult<TaskTodoItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name != null && String(params.name).trim() !== '') q.name = String(params.name).trim();
  if (params.category != null && String(params.category).trim() !== '') q.category = String(params.category);
  if (params.processDefinitionKey != null && String(params.processDefinitionKey).trim() !== '')
    q.processDefinitionKey = String(params.processDefinitionKey);
  if (params.startUserId != null) q.startUserId = params.startUserId;
  Object.assign(q, toCreateTimeQuery(params.createTime ?? undefined));
  return get<PageResult<TaskTodoItem>>('/bpm/task/todo-page', q);
}

/**
 * 已办分页（我审批的 - 已办）
 * 接口：GET /bpm/task/done-page
 * 入参与后端 BpmTaskPageReqVO 一致（含 status 审批结果）
 */
export function getTaskDonePage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  status?: number;
  processDefinitionKey?: string;
  createTime?: string[] | null;
  startUserId?: number;
}): Promise<PageResult<TaskDoneItem>> {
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
  return get<PageResult<TaskDoneItem>>('/bpm/task/done-page', q);
}

/**
 * 抄送我的分页（我审批的 - 抄送我）
 * 接口：GET /bpm/task/copy-page（与后端 BpmTaskCopyPageReqVO 对齐；若后端未实现则前端可回退为 done-page）
 */
export function getTaskCopyPage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  processDefinitionKey?: string;
  createTime?: string[] | null;
  startUserId?: number;
  /** 审批状态：2=通过 3=拒绝 */
  status?: number;
}): Promise<PageResult<TaskDoneItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name != null && String(params.name).trim() !== '') q.name = String(params.name).trim();
  if (params.category != null && String(params.category).trim() !== '') q.category = String(params.category);
  if (params.processDefinitionKey != null && String(params.processDefinitionKey).trim() !== '')
    q.processDefinitionKey = String(params.processDefinitionKey);
  if (params.startUserId != null) q.startUserId = params.startUserId;
  if (params.status !== undefined && params.status !== null) q.status = params.status;
  Object.assign(q, toCreateTimeQuery(params.createTime ?? undefined));
  return get<PageResult<TaskDoneItem>>('/bpm/task/copy-page', q);
}

export function approveTask(data: { id: string; reason?: string; variables?: Record<string, unknown>; nextAssignees?: Record<string, number[]>; signPicUrl?: string }): Promise<unknown> {
  return put('/bpm/task/approve', data);
}

export function rejectTask(data: { id: string; reason?: string }): Promise<unknown> {
  return put('/bpm/task/reject', data);
}

/** 抄送 */
export function copyTask(data: { id: string; copyUserIds: number[]; copyReason?: string }): Promise<unknown> {
  return put('/bpm/task/copy', data);
}

/** 转办 */
export function transferTask(data: { id: string; assigneeUserId: number; reason?: string }): Promise<unknown> {
  return put('/bpm/task/transfer', data);
}

/** 委派 */
export function delegateTask(data: { id: string; delegateUserId: number; reason?: string }): Promise<unknown> {
  return put('/bpm/task/delegate', data);
}

/** 加签（type: 向前加签 before / 向后加签 after） */
export function signCreateTask(data: {
  id: string;
  type: 'before' | 'after';
  reason?: string;
  userIds: number[];
}): Promise<unknown> {
  return put('/bpm/task/create-sign', data);
}

/** 减签 */
export function signDeleteTask(data: { id: string; reason?: string }): Promise<unknown> {
  return delWithBody('/bpm/task/delete-sign', data);
}

/** 退回（获取可退回节点列表） */
export function getTaskListByReturn(taskId: string): Promise<{ taskDefinitionKey: string; name: string }[]> {
  return get('/bpm/task/list-by-return', { id: taskId });
}

/** 退回 */
export function returnTask(data: {
  id: string;
  reason: string;
  targetTaskDefinitionKey: string;
}): Promise<unknown> {
  return put('/bpm/task/return', data);
}
