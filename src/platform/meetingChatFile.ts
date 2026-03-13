/**
 * 会议聊天文件：保存到我的云盘
 *
 * 将会议聊天附件下载到临时文件，再上传到企业云盘 - 我的云盘，
 * 便于跨设备访问、与同事协作。
 */
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { downloadFileInApp } from '@/src/platform/cloudDownload';
import { directUploadCloudFileWithProgress } from '@/src/services/cloud/file';
import { SPACE_TYPE } from '@/src/services/cloud/constants';

export type SaveToMyCloudResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * 确保 URL 为绝对地址（用于下载）
 */
function ensureAbsoluteUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const base = config.API_BASE_URL.replace(/\/admin-api\/?$/i, '');
  return base + (url.startsWith('/') ? url : '/' + url);
}

/**
 * 将会议聊天附件保存到我的云盘
 *
 * @param attachmentUrl 附件访问 URL（可为相对或绝对路径）
 * @param fileName 文件名
 * @param onProgress 可选，进度回调 (phase, loaded, total)，phase: 'download' | 'upload'
 */
export async function saveToMyCloud(
  attachmentUrl: string,
  fileName: string,
  onProgress?: (phase: 'download' | 'upload', loaded: number, total: number) => void
): Promise<SaveToMyCloudResult> {
  const url = ensureAbsoluteUrl(attachmentUrl);
  const token = getToken();
  const tenantId = getTenantId();

  const downloadResult = await downloadFileInApp(
    url,
    fileName,
    token,
    (p) => onProgress?.('download', p.totalBytesWritten, p.totalBytesExpectedToWrite),
    tenantId
  );

  if (!downloadResult.ok) {
    return { ok: false, error: downloadResult.error };
  }

  try {
    await directUploadCloudFileWithProgress({
      uri: downloadResult.localUri,
      fileName,
      folderId: null,
      spaceType: SPACE_TYPE.PERSONAL,
      onProgress: (loaded, total) => onProgress?.('upload', loaded, total),
    });
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : '上传失败';
    return { ok: false, error: msg };
  }
}
