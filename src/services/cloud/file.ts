/**
 * 云盘文件 API（与 Web /infra/cloud/file 一致）
 */
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { ensureAuthorized, get, post, put, del } from '@/src/services/api';
import type { CloudFileVO } from './types';

const PREFIX = '/infra/cloud/file';
const baseURL = config.API_BASE_URL;

/** 直接上传文件到云盘（与 Web directUpload 一致） */
export async function directUploadCloudFile(params: {
  uri: string;
  fileName: string;
  folderId: number | null;
  spaceType: number;
  deptId?: number | null;
}): Promise<CloudFileVO> {
  const formData = new FormData();
  formData.append('file', {
    uri: params.uri,
    name: params.fileName,
    type: 'application/octet-stream',
  } as any);
  if (params.folderId != null) {
    formData.append('folderId', String(params.folderId));
  }
  formData.append('spaceType', String(params.spaceType));
  if (params.deptId != null && params.deptId !== undefined) {
    formData.append('deptId', String(params.deptId));
  }

  const url = `${baseURL}${PREFIX}/direct-upload`;
  const headers: Record<string, string> = {};
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });
  await ensureAuthorized(res);
  if (!res.ok) throw new Error(`上传失败 HTTP ${res.status}`);
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('上传响应不是 JSON');
  }
  const code = json?.code != null ? Number(json.code) : null;
  if (code !== null && code !== 0 && code !== 200) {
    throw new Error(json?.msg || `上传失败(${code})`);
  }
  const data = json?.data ?? json;
  return data as CloudFileVO;
}

export async function getCloudFile(id: number): Promise<CloudFileVO> {
  const data = await get<CloudFileVO>(PREFIX + '/get', { id });
  return data as CloudFileVO;
}

export async function deleteCloudFile(id: number): Promise<void> {
  await del(`${PREFIX}/delete`, { id });
}

export async function renameCloudFile(data: { id: number; name: string }): Promise<void> {
  await put(`${PREFIX}/rename`, data);
}

/** 获取下载地址（代理下载，与 Web 一致） */
export function getCloudFileDownloadUrl(id: number): string {
  return `${baseURL}/infra/cloud/file/download/${id}`;
}
