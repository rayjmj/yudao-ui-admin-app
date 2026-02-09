import { get, post, del } from '@/src/services/api';

/** 汇报评论 VO */
export interface ReportCommentVO {
  id: number;
  reportId: number;
  userId?: number;
  userNickname?: string;
  userAvatar?: string;
  content: string;
  parentId?: number;
  createTime?: string;
  children?: ReportCommentVO[];
}

/** 发表评论 */
export async function createComment(data: {
  reportId: number;
  content: string;
  parentId?: number;
}): Promise<number> {
  return await post<number>('/bpm/report-comment/create', data);
}

/** 删除评论 */
export async function deleteComment(id: number): Promise<boolean> {
  return await del<boolean>(`/bpm/report-comment/delete?id=${id}`);
}

/** 获取汇报的评论列表 */
export async function getCommentList(reportId: number): Promise<ReportCommentVO[]> {
  return await get<ReportCommentVO[]>(`/bpm/report-comment/list?reportId=${reportId}`);
}
