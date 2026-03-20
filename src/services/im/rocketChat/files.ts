/**
 * Rocket.Chat 文件：上传、代理 URL
 */
import { Platform } from 'react-native';
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { notifyMessageSent } from './messages';
import type { RcMessage, UploadProgressCallback } from './types';

function buildRcUploadFormData(
  fileUri: string,
  fileName: string,
  mimeType: string,
  roomId: string,
  description?: string
): FormData {
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: fileName,
    type: mimeType,
  } as unknown as Blob);
  formData.append('roomId', roomId);
  if (description) formData.append('description', description);
  return formData;
}

function parseRcUploadJson(text: string): { message?: RcMessage } {
  try {
    const json = JSON.parse(text) as { data?: { message?: RcMessage }; message?: RcMessage };
    const msg = json?.data?.message ?? json?.message;
    return { message: msg ?? undefined };
  } catch {
    return {};
  }
}

export async function uploadFile(
  roomId: string,
  fileUri: string,
  fileName: string,
  mimeType: string,
  description?: string,
  onProgress?: UploadProgressCallback
): Promise<RcMessage | null> {
  const isHarmony = (Platform.OS as string) === 'harmony';
  // 鸿蒙 RNOH：部分实现只认沙箱绝对路径；部分只认 file://。各请求单独 new FormData（fetch 会消费 body）
  const uriNoScheme =
    isHarmony && fileUri.startsWith('file://') ? fileUri.slice('file://'.length) : fileUri;

  const url = `${config.API_BASE_URL}/system/rocket-chat/upload`;
  const headers: Record<string, string> = { 'X-Platform': Platform.OS };
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;

  const doUploadHarmonyFetch = async (uri: string): Promise<{ message?: RcMessage }> => {
    try {
      const fd = buildRcUploadFormData(uri, fileName, mimeType, roomId, description);
      const res = await fetch(url, { method: 'POST', headers, body: fd });
      const text = await res.text();
      if (!res.ok) return {};
      return parseRcUploadJson(text);
    } catch {
      return {};
    }
  };

  const doUpload = (uri: string): Promise<{ message?: RcMessage }> =>
    new Promise((resolve) => {
      const fd = buildRcUploadFormData(uri, fileName, mimeType, roomId, description);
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
        resolve(parseRcUploadJson(xhr.responseText));
      };
      xhr.onerror = () => resolve({});
      xhr.send(fd as unknown as XMLHttpRequestBodyInit);
    });

  try {
    let res: { message?: RcMessage };
    if (isHarmony) {
      res = await doUploadHarmonyFetch(uriNoScheme);
      if (!res?.message) res = await doUpload(uriNoScheme);
      if (!res?.message && fileUri !== uriNoScheme) res = await doUploadHarmonyFetch(fileUri);
    } else {
      res = await doUpload(fileUri);
      if (!res?.message) res = await doUpload(fileUri);
    }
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
