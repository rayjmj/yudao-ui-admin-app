/**
 * 云盘下载：App 内下载（带鉴权 + 进度回调）
 *
 * 使用 expo-file-system 的 createDownloadResumable，自动携带 Authorization 请求头，
 * 支持实时进度更新，文件保存到 App 沙箱 documentDirectory。
 * 鸿蒙端通过 shims/expo-file-system.js 提供兼容实现。
 */
import * as FileSystem from 'expo-file-system/legacy';
import { Platform, Share } from 'react-native';

export type DownloadProgress = {
  totalBytesWritten: number;
  totalBytesExpectedToWrite: number;
};

export type DownloadResult =
  | { ok: true; localUri: string }
  | { ok: false; error: string };

export async function downloadFileInApp(
  downloadUrl: string,
  fileName: string,
  token: string | null,
  onProgress?: (p: DownloadProgress) => void,
  tenantId?: string | number | null,
): Promise<DownloadResult> {
  try {
    const dir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? '';
    const safeFileName = fileName.replace(/[/\\:*?"<>|]/g, '_');
    const fileUri = `${dir}cloud_downloads/${safeFileName}`;

    await FileSystem.makeDirectoryAsync(`${dir}cloud_downloads/`, { intermediates: true }).catch(() => {});

    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (tenantId != null && tenantId !== '') {
      headers['tenant-id'] = String(tenantId);
    }

    const downloadResumable = FileSystem.createDownloadResumable(
      downloadUrl,
      fileUri,
      { headers },
      (data) => {
        if (onProgress) {
          onProgress({
            totalBytesWritten: data.totalBytesWritten,
            totalBytesExpectedToWrite: data.totalBytesExpectedToWrite,
          });
        }
      },
    );

    const result = await downloadResumable.downloadAsync();
    if (!result) {
      return { ok: false, error: '下载返回为空' };
    }
    if (result.status >= 400) {
      return { ok: false, error: `服务器错误 (HTTP ${result.status})` };
    }
    return { ok: true, localUri: result.uri };
  } catch (e) {
    const msg = e instanceof Error ? e.message : '下载失败';
    return { ok: false, error: msg };
  }
}

export async function shareDownloadedFile(localUri: string): Promise<void> {
  try {
    if ((Platform.OS as string) === 'harmony') {
      // 鸿蒙端：localUri 可能不是真实文件路径（shim 限制），
      // 尝试通过 Share 分享 URL；若 Share 不可用则静默忽略
      await Share.share({ message: localUri }).catch(() => {});
    } else {
      await Share.share(
        Platform.OS === 'ios'
          ? { url: localUri }
          : { message: localUri },
      );
    }
  } catch {
    // user cancelled
  }
}

export function getDownloadMethodLabel(): string {
  return '已下载到本地';
}
