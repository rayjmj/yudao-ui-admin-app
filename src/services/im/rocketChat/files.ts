/**
 * Rocket.Chat 文件：上传、代理 URL
 */
import { Platform } from 'react-native';
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { notifyMessageSent } from './messages';
import type { RcMessage, UploadProgressCallback } from './types';

export async function uploadFile(
  roomId: string,
  fileUri: string,
  fileName: string,
  mimeType: string,
  description?: string,
  onProgress?: UploadProgressCallback
): Promise<RcMessage | null> {
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: fileName,
    type: mimeType,
  } as unknown as Blob);
  formData.append('roomId', roomId);
  if (description) formData.append('description', description);

  const url = `${config.API_BASE_URL}/system/rocket-chat/upload`;
  const headers: Record<string, string> = { 'X-Platform': Platform.OS };
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;

  const doUpload = (): Promise<{ message?: RcMessage }> =>
    new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      if (onProgress) {
        xhr.upload.addEventListener('progress', (e) => {
          onProgress(e.loaded, e.lengthComputable ? e.total : 0);
        });
      }
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) {
          resolve({});
          return;
        }
        try {
          const json = JSON.parse(xhr.responseText) as { data?: { message?: RcMessage }; message?: RcMessage };
          const msg = json?.data?.message ?? json?.message;
          resolve({ message: msg ?? undefined });
        } catch {
          resolve({});
        }
      };
      xhr.onerror = () => resolve({});
      xhr.send(formData as unknown as XMLHttpRequestBodyInit);
    });

  try {
    let res = await doUpload();
    if (!res?.message) res = await doUpload();
    const msg = res?.message ?? null;
    if (msg) {
      const preview =
        msg.msg?.trim() ||
        (msg.attachments?.some((a) => a.image_url) ? '[图片]' : msg.attachments?.some((a) => a.audio_url) ? '语音消息' : '[文件]');
      notifyMessageSent(roomId, preview, msg.ts).catch(() => {});
    }
    return msg;
  } catch {
    return null;
  }
}

export function getRcFileProxyUrl(path?: string, accessToken?: string): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const base = `${config.API_BASE_URL}/system/rocket-chat/file-proxy`;
  const qs = `path=${encodeURIComponent(path)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
  return `${base}?${qs}`;
}
