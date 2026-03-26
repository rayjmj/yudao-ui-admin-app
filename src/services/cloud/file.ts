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
  return directUploadCloudFileWithProgress(params).then((r) => r.data);
}

/** 带进度的上传，用于显示上传进度条 */
export function directUploadCloudFileWithProgress(params: {
  uri: string;
  fileName: string;
  folderId: number | null;
  spaceType: number;
  deptId?: number | null;
  onProgress?: (loaded: number, total: number) => void;
}): Promise<{ data: CloudFileVO }> {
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
  const t = getToken();
  const tid = getTenantId();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    if (t) xhr.setRequestHeader('Authorization', `Bearer ${t}`);
    if (tid) xhr.setRequestHeader('tenant-id', String(tid));

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && params.onProgress) {
        params.onProgress(e.loaded, e.total);
      }
    };

    xhr.onload = () => {
      ensureAuthorized({ status: xhr.status } as Response)
        .then(() => {
          if (xhr.status < 200 || xhr.status >= 300) {
            let detail = '';
            try { detail = xhr.responseText?.slice(0, 200) || ''; } catch { /* ignore */ }
            reject(new Error(`上传失败 HTTP ${xhr.status}${detail ? ': ' + detail : ''}`));
            return;
          }
          let json: any;
          try {
            json = JSON.parse(xhr.responseText || '{}');
          } catch {
            reject(new Error('上传响应不是 JSON'));
            return;
          }
          const code = json?.code != null ? Number(json.code) : null;
          if (code !== null && code !== 0 && code !== 200) {
            reject(new Error(json?.msg || `上传失败(${code})`));
            return;
          }
          const data = json?.data ?? json;
          resolve({ data: data as CloudFileVO });
        })
        .catch(reject);
    };

    xhr.onerror = () => reject(new Error('网络请求失败'));
    xhr.send(formData as any);
  });
}

export async function getCloudFile(id: number): Promise<CloudFileVO> {
  const data = await get<CloudFileVO>(PREFIX + '/get', { id });
  return data as CloudFileVO;
}

export async function deleteCloudFile(id: number): Promise<void> {
  await del(`${PREFIX}/delete`, { id });
}

export async function renameCloudFile(data: { id: number; name: string }): Promise<void> {
  await put(`${PREFIX}/rename?id=${data.id}&name=${encodeURIComponent(data.name)}`);
}

/** 获取下载地址（代理下载，与 Web 一致） */
export function getCloudFileDownloadUrl(id: number): string {
  return `${baseURL}/infra/cloud/file/download/${id}`;
}

/** 获取预签名下载 URL（直接访问对象存储，无需认证 headers） */
export async function getCloudFileSignedUrl(id: number): Promise<string | null> {
  const data = await get<string>(PREFIX + '/download-url', { id });
  return (typeof data === 'string' && data) ? data : null;
}

/** 获取 kkFileView 文档预览 URL */
export async function getCloudFilePreviewUrl(id: number): Promise<string | null> {
  const data = await get<string>(PREFIX + '/preview-url/' + id);
  return (typeof data === 'string' && data) ? data : null;
}
