/**
 * 云盘分享 API（与 Web /infra/cloud/share 一致）
 */
import { get, post, put } from '@/src/services/api';
import { config } from '@/src/config';

const PREFIX = '/infra/cloud/share';

/** 根据 shareCode 生成分享链接（与 Web 端云盘分享页路径一致） */
export function buildShareUrl(shareCode: string): string {
  const base = config.WEB_BASE_URL.replace(/\/+$/, '');
  return `${base}/share/${shareCode}`;
}

/** 创建分享请求参数 */
export interface CloudShareCreateReqVO {
  shareType: number; // 1-内部分享 2-外链分享
  resourceType: number; // 1-文件 2-文件夹
  resourceId: number;
  password?: string;
  expireTime?: string; // yyyy-MM-dd HH:mm:ss
  maxDownloadCount?: number;
}

/** 创建分享，返回完整分享信息（含 shareCode、password 用于展示链接和提取码） */
export async function createCloudShare(data: CloudShareCreateReqVO): Promise<CloudShareVO> {
  const res = await post<CloudShareVO | number>(`${PREFIX}/create`, data);
  if (res && typeof res === 'object' && 'shareCode' in res) return res as CloudShareVO;
  const id = typeof res === 'number' ? res : (res as any)?.id ?? 0;
  if (!id) throw new Error('创建分享失败');
  const page = await getCloudSharePage({ pageNo: 1, pageSize: 1 });
  const created = page.list?.find((s) => s.id === id);
  if (created) return created;
  throw new Error('创建分享成功，但获取分享详情失败');
}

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
  spaceType?: number; // 1-个人 2-部门 3-企业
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
  spaceType?: number;
}): Promise<CloudSharePageResult> {
  const data = await get<CloudSharePageResult>(`${PREFIX}/page`, params as any);
  return data ?? { list: [], total: 0 };
}

/** 更新分享（提取码、有效期，与 Web 端一致） */
export interface CloudShareUpdateReqVO {
  id: number;
  password?: string | null;
  expireTime?: string | null;
}

export async function updateCloudShare(data: CloudShareUpdateReqVO): Promise<void> {
  await put(`${PREFIX}/update`, data);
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
