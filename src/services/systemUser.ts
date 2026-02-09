/**
 * 系统用户管理 API（与 Web 端 /system/user 一致，用于通讯录）
 */
import { get } from '@/src/services/api';

export interface SystemUserVO {
  id: number;
  username: string;
  nickname: string;
  deptId: number;
  /** 岗位 ID 列表，后端可能返回 number[] 或 string[] */
  postIds?: number[] | string[];
  email?: string;
  mobile?: string;
  sex?: number;
  avatar?: string;
  status: number;
  remark?: string;
  loginDate?: string;
  createTime?: string;
}

export interface UserPageResult {
  list: SystemUserVO[];
  total: number;
}

/** 分页查询用户列表（可按部门筛选） */
export async function getUserPage(params: {
  pageNo?: number;
  pageSize?: number;
  deptId?: number;
  username?: string;
  nickname?: string;
  status?: number;
}): Promise<UserPageResult> {
  const data = await get<UserPageResult>('/system/user/page', params as any);
  return data ?? { list: [], total: 0 };
}

/** 获取用户精简列表 */
export async function getSimpleUserList(): Promise<SystemUserVO[]> {
  const data = await get<SystemUserVO[]>('/system/user/simple-list');
  return Array.isArray(data) ? data : [];
}

/** 查询用户详情 */
export async function getUser(id: number): Promise<SystemUserVO> {
  const data = await get<SystemUserVO>('/system/user/get', { id });
  return data as SystemUserVO;
}
