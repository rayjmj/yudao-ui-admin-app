/**
 * 岗位 API（与 Web 端 /system/post 一致）
 */
import { get } from '@/src/services/api';

export interface PostVO {
  id?: number;
  name: string;
  code: string;
  sort: number;
  status: number;
  remark?: string;
}

/** 获取岗位精简列表 */
export async function getSimplePostList(): Promise<PostVO[]> {
  const data = await get<PostVO[]>('/system/post/simple-list');
  return Array.isArray(data) ? data : [];
}
