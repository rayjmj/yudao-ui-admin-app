/**
 * 云盘分享 API（与 Web /infra/cloud/share 一致）
 */
import { get, post, put } from '@/src/services/api';

const PREFIX = '/infra/cloud/share';

export interface CloudShareVO {
  id: number;
  shareType: number; // 1-内部分享 2-外链分享
  resourceType: number; // 1-文件 2-文件夹
  resourceId: number;
  resourceName: string;
  shareCode: string;
  password: string | null;
  expireTime: string | null;
  viewCount: number;
  downloadCount: number;
  maxDownloadCount: number | null;
  status: number; // 1-正常 2-已过期 3-已取消
  creatorId: number;
  creatorName?: string;
  createTime: string;
}

export interface CloudSharePageResult {
  list: CloudShareVO[];
  total: number;
}

/** 查询我创建的分享分页列表 */
export async function getCloudSharePage(params: {
  pageNo?: number;
  pageSize?: number;
}): Promise<CloudSharePageResult> {
  const data = await get<CloudSharePageResult>(`${PREFIX}/page`, params as any);
  return data ?? { list: [], total: 0 };
}

/** 取消分享 */
export async function cancelCloudShare(id: number): Promise<void> {
  await put(`${PREFIX}/cancel`, undefined);
  // Web 端是 query 参数
  // 这里用 put + query
}

/** 取消分享（用 query 参数方式，与 Web 端一致） */
export async function cancelCloudShareById(id: number): Promise<void> {
  await put(`${PREFIX}/cancel?id=${id}`);
}

/** 批量取消分享 */
export async function batchCancelCloudShare(ids: number[]): Promise<void> {
  await put(`${PREFIX}/batch-cancel`, { ids });
}
