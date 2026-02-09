/**
 * 云盘文件夹 API（与 Web /infra/cloud/folder 一致）
 */
import { get, post, put, del } from '@/src/services/api';
import type { CloudFolderVO, CloudFolderCreateReqVO, CloudFolderContentVO } from './types';

const PREFIX = '/infra/cloud/folder';

export async function getCloudFolderContent(
  folderId: number | null,
  params?: { spaceType?: number; deptId?: number }
): Promise<CloudFolderContentVO> {
  const p: Record<string, string | number> = {};
  if (folderId != null) p.folderId = folderId;
  if (params?.spaceType != null) p.spaceType = params.spaceType;
  if (params?.deptId != null) p.deptId = params.deptId;
  const data = await get<CloudFolderContentVO>(`${PREFIX}/content`, p as any);
  return data as CloudFolderContentVO;
}

export async function createCloudFolder(data: CloudFolderCreateReqVO): Promise<number> {
  const res = await post<number>(`${PREFIX}/create`, data);
  return typeof res === 'number' ? res : (res as any)?.id ?? 0;
}

/** 部门云盘新建文件夹后设置可见权限（与 Web 一致） */
export async function updateCloudFolderPermission(data: {
  id: number;
  visibleScope: number;
  visibleUserIds?: number[];
}): Promise<void> {
  await put(`${PREFIX}/update-permission`, data);
}

export async function getCloudFolderPath(folderId: number): Promise<CloudFolderVO[]> {
  const data = await get<CloudFolderVO[]>(`${PREFIX}/path`, { folderId });
  return Array.isArray(data) ? data : [];
}

export async function getCloudFolderTree(spaceType: number, deptId?: number): Promise<CloudFolderVO[]> {
  const p: Record<string, number> = { spaceType };
  if (deptId != null) p.deptId = deptId;
  const data = await get<CloudFolderVO[]>(`${PREFIX}/tree`, p as any);
  return Array.isArray(data) ? data : [];
}

export async function getCloudFolder(id: number): Promise<CloudFolderVO> {
  const data = await get<CloudFolderVO>(`${PREFIX}/get`, { id });
  return data as CloudFolderVO;
}

export async function updateCloudFolder(data: { id: number; name: string }): Promise<void> {
  await put(`${PREFIX}/update`, data);
}

export async function deleteCloudFolder(id: number): Promise<void> {
  await del(`${PREFIX}/delete`, { id });
}

export async function getCloudFolderVisibleUsers(folderId: number): Promise<number[]> {
  const data = await get<number[]>(`${PREFIX}/visible-users`, { folderId });
  return Array.isArray(data) ? data : [];
}
