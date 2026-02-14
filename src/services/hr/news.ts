/**
 * HR 新闻接口（与 yudao-cloud hr 模块对接）
 */
import { get } from '@/src/services/api';

export interface NewsVO {
  id: number;
  title: string;
  content?: string;
  summary?: string;
  status?: number;
  createTime?: string;
  creator?: string;
}

export interface PageResult<T> {
  list: T[];
  total: number;
}

/** 分页查询新闻（管理端用，可传 status 筛选） */
export async function getNewsPage(params: {
  pageNo: number;
  pageSize: number;
  title?: string;
  status?: number;
}): Promise<PageResult<NewsVO>> {
  const q = new URLSearchParams();
  q.set('pageNo', String(params.pageNo));
  q.set('pageSize', String(params.pageSize));
  if (params.title) q.set('title', params.title);
  if (params.status !== undefined) q.set('status', String(params.status));
  return await get<PageResult<NewsVO>>(`/hr/news/page?${q.toString()}`);
}

/** 分页查询新闻（仅开启状态，后端强制 status=1，供 App 端使用） */
export async function getNewsPageOpen(params: {
  pageNo: number;
  pageSize: number;
  title?: string;
}): Promise<PageResult<NewsVO>> {
  const q = new URLSearchParams();
  q.set('pageNo', String(params.pageNo));
  q.set('pageSize', String(params.pageSize));
  if (params.title) q.set('title', params.title);
  return await get<PageResult<NewsVO>>(`/hr/news/page-open?${q.toString()}`);
}

/** 工作台展示用：仅开启状态，最多 limit 条 */
export async function getNewsListLatest(limit = 5): Promise<NewsVO[]> {
  const res = await getNewsPageOpen({ pageNo: 1, pageSize: limit });
  return res?.list ?? [];
}

/** 新闻详情（兼容后端 CommonResult：支持 data 包装与直接返回 VO） */
export async function getNews(id: number): Promise<NewsVO> {
  const url = `/hr/news/get?id=${id}`;
  const raw = await get<NewsVO | { code?: number; data?: NewsVO }>(url);
  const data: NewsVO | null =
    raw && typeof raw === 'object' && raw !== null && 'data' in raw && (raw as { data?: NewsVO }).data != null
      ? (raw as { data: NewsVO }).data
      : (raw as NewsVO | null);
  const vo = (data ?? {}) as NewsVO;
  if (vo && typeof vo === 'object' && vo.content === undefined) {
    (vo as Record<string, unknown>).content = '';
  }
  return vo;
}
