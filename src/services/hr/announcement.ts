/**
 * HR 公告接口（与 yudao-cloud hr 模块对接）
 */
import { get } from '@/src/services/api';

export interface AnnouncementVO {
  id: number;
  title: string;
  content?: string;
  status?: number;
  createTime?: string;
  creator?: string;
}

export interface PageResult<T> {
  list: T[];
  total: number;
}

/** 分页查询公告（管理端用，可传 status 筛选） */
export async function getAnnouncementPage(params: {
  pageNo: number;
  pageSize: number;
  title?: string;
  status?: number;
}): Promise<PageResult<AnnouncementVO>> {
  const q = new URLSearchParams();
  q.set('pageNo', String(params.pageNo));
  q.set('pageSize', String(params.pageSize));
  if (params.title) q.set('title', params.title);
  if (params.status !== undefined) q.set('status', String(params.status));
  return await get<PageResult<AnnouncementVO>>(`/hr/announcement/page?${q.toString()}`);
}

/** 分页查询公告（仅开启状态，后端强制 status=1，供 App 端使用） */
export async function getAnnouncementPageOpen(params: {
  pageNo: number;
  pageSize: number;
  title?: string;
}): Promise<PageResult<AnnouncementVO>> {
  const q = new URLSearchParams();
  q.set('pageNo', String(params.pageNo));
  q.set('pageSize', String(params.pageSize));
  if (params.title) q.set('title', params.title);
  return await get<PageResult<AnnouncementVO>>(`/hr/announcement/page-open?${q.toString()}`);
}

/** 工作台展示用：仅开启状态，最多 limit 条 */
export async function getAnnouncementListLatest(limit = 5): Promise<AnnouncementVO[]> {
  const res = await getAnnouncementPageOpen({ pageNo: 1, pageSize: limit });
  return res?.list ?? [];
}

/** 公告详情（兼容后端 CommonResult：支持 data 包装与直接返回 VO） */
export async function getAnnouncement(id: number): Promise<AnnouncementVO> {
  const url = `/hr/announcement/get?id=${id}`;
  const raw = await get<AnnouncementVO | { code?: number; data?: AnnouncementVO }>(url);
  const data: AnnouncementVO | null =
    raw && typeof raw === 'object' && raw !== null && 'data' in raw && (raw as { data?: AnnouncementVO }).data != null
      ? (raw as { data: AnnouncementVO }).data
      : (raw as AnnouncementVO | null);
  const vo = (data ?? {}) as AnnouncementVO;
  if (vo && typeof vo === 'object' && vo.content === undefined) {
    (vo as Record<string, unknown>).content = '';
  }
  return vo;
}
