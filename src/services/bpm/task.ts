/**
 * BPM 任务接口（与 Web 端 yudao-ui-admin-vue3 共用同一后端）
 */
import { get, put } from '@/src/services/api';

export type TaskTodoItem = {
  id: string;
  name: string;
  createTime: string;
  processInstanceId: string;
  processInstance: {
    id: string;
    name: string;
    summary?: { key: string; value: string }[];
    startUser?: { nickname: string; avatar?: string };
    createTime: string;
  };
};

export type TaskDoneItem = TaskTodoItem & { result?: number };

export type PageResult<T> = { list: T[]; total: number };

export function getTaskTodoPage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  processDefinitionKey?: string;
  createTime?: string[];
}): Promise<PageResult<TaskTodoItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name) q.name = params.name;
  if (params.category) q.category = params.category;
  if (params.processDefinitionKey) q.processDefinitionKey = params.processDefinitionKey;
  return get<PageResult<TaskTodoItem>>('/bpm/task/todo-page', q);
}

export function getTaskDonePage(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  category?: string;
  status?: number;
  processDefinitionKey?: string;
  createTime?: string[];
}): Promise<PageResult<TaskDoneItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.name) q.name = params.name;
  if (params.category) q.category = params.category;
  if (params.status !== undefined) q.status = params.status;
  if (params.processDefinitionKey) q.processDefinitionKey = params.processDefinitionKey;
  return get<PageResult<TaskDoneItem>>('/bpm/task/done-page', q);
}

export function approveTask(data: { id: string; reason?: string; variables?: Record<string, unknown>; nextAssignees?: Record<string, number[]>; signPicUrl?: string }): Promise<unknown> {
  return put('/bpm/task/approve', data);
}

export function rejectTask(data: { id: string; reason?: string }): Promise<unknown> {
  return put('/bpm/task/reject', data);
}
