import { get, post, put, del } from '@/src/services/api';

/** 汇报记录 VO */
export interface ReportVO {
  id: number;
  templateId: number;
  templateName?: string;
  templateType?: number;
  userId?: number;
  userNickname?: string;
  userAvatar?: string;
  deptName?: string;
  title?: string;
  content: Record<string, any>;
  reportDate: string;
  status: number;
  readCount?: number;
  commentCount?: number;
  createTime?: string;
  receivers?: ReceiverVO[];
}

/** 接收人 VO */
export interface ReceiverVO {
  userId: number;
  userNickname?: string;
  userAvatar?: string;
  readStatus: number;
  readTime?: string;
}

/** 分页结果 */
export interface PageResult<T> {
  list: T[];
  total: number;
}

/** 提交/保存汇报 */
export async function createReport(data: {
  templateId: number;
  title?: string;
  content: Record<string, any>;
  reportDate: string;
  receiverIds?: number[];
  status: number;
}): Promise<number> {
  return await post<number>('/bpm/report/create', data);
}

/** 更新汇报草稿 */
export async function updateReport(data: {
  id: number;
  templateId: number;
  title?: string;
  content: Record<string, any>;
  reportDate: string;
  receiverIds?: number[];
  status: number;
}): Promise<number> {
  return await put<number>('/bpm/report/update', data);
}

/** 删除汇报 */
export async function deleteReport(id: number): Promise<boolean> {
  return await del<boolean>(`/bpm/report/delete?id=${id}`);
}

/** 获得汇报详情 */
export async function getReport(id: number): Promise<ReportVO> {
  return await get<ReportVO>(`/bpm/report/get?id=${id}`);
}

/** 我提交的汇报分页 */
export async function getMyReportPage(params: {
  pageNo: number;
  pageSize: number;
  templateId?: number;
  status?: number;
}): Promise<PageResult<ReportVO>> {
  const query = new URLSearchParams();
  query.set('pageNo', String(params.pageNo));
  query.set('pageSize', String(params.pageSize));
  if (params.templateId) query.set('templateId', String(params.templateId));
  if (params.status !== undefined) query.set('status', String(params.status));
  return await get<PageResult<ReportVO>>(`/bpm/report/page-my?${query.toString()}`);
}

/** 我收到的汇报分页 */
export async function getReceivedReportPage(params: {
  pageNo: number;
  pageSize: number;
  templateId?: number;
}): Promise<PageResult<ReportVO>> {
  const query = new URLSearchParams();
  query.set('pageNo', String(params.pageNo));
  query.set('pageSize', String(params.pageSize));
  if (params.templateId) query.set('templateId', String(params.templateId));
  return await get<PageResult<ReportVO>>(`/bpm/report/page-received?${query.toString()}`);
}

/** 标记已读 */
export async function readReport(id: number): Promise<boolean> {
  return await put<boolean>(`/bpm/report/read?id=${id}`);
}
