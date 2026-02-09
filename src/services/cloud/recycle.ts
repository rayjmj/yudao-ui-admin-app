/**
 * 云盘回收站 API（与 Web /infra/cloud/recycle 一致）
 */
import { get, put, delWithBody } from '@/src/services/api';

const PREFIX = '/infra/cloud/recycle';

export interface CloudRecycleItemVO {
  id: number;
  resourceType: number;
  resourceId: number;
  resourceName: string;
  originalPath: string;
  size: number;
  deletedTime: string;
  deletedBy: number;
  deletedByName?: string;
}

export async function getCloudRecycleList(params: {
  spaceType: number;
  deptId?: number;
}): Promise<CloudRecycleItemVO[]> {
  const data = await get<CloudRecycleItemVO[]>(`${PREFIX}/list`, params as any);
  return Array.isArray(data) ? data : [];
}

export async function restoreCloudRecycle(data: { resourceType: number; resourceIds: number[] }): Promise<void> {
  await put(`${PREFIX}/restore`, data);
}

export async function permanentDeleteCloudRecycle(data: { resourceType: number; resourceIds: number[] }): Promise<void> {
  await delWithBody(`${PREFIX}/permanent-delete`, data);
}
