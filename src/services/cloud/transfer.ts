/**
 * 云盘传输记录 API
 */
import { get, post, del } from '@/src/services/api';

const PREFIX = '/infra/cloud/transfer-record';

export interface CloudTransferRecordVO {
  id: number;
  type: number; // 1-下载 2-上传
  fileId?: number;
  fileName: string;
  fileSize?: number;
  status: number; // 1-进行中 2-成功 3-失败
  errorMsg?: string;
  createTime: string;
}

export interface TransferRecordPageResult {
  list: CloudTransferRecordVO[];
  total: number;
}

/** 创建传输记录 */
export async function createTransferRecord(data: {
  type: number;
  fileId?: number;
  fileName: string;
  fileSize?: number;
  status: number;
  errorMsg?: string;
}): Promise<number> {
  return post<number>(PREFIX + '/create', data);
}

/** 获取当前用户的传输记录分页 */
export async function getTransferRecordMyPage(params: {
  pageNo: number;
  pageSize: number;
  type?: number;
  status?: number;
  fileName?: string;
}): Promise<TransferRecordPageResult> {
  return get<TransferRecordPageResult>(PREFIX + '/my-page', params as any);
}

/** 清空当前用户的传输记录 */
export async function clearTransferRecords(type?: number): Promise<void> {
  await del(PREFIX + '/clear', type != null ? { type } : undefined);
}

/** 删除指定传输记录 */
export async function deleteTransferRecords(ids: number[]): Promise<void> {
  await del(PREFIX + '/delete', { ids: ids.join(',') });
}
