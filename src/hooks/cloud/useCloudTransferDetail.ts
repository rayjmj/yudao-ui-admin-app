/**
 * 云盘传输详情操作：用其他应用打开、保存到相册
 *
 * 核心策略（参考主流网盘 App）：
 * 1. 文件已在本地 → 直接打开分享面板，秒开
 * 2. 文件不在本地（换设备、缓存清理）→ 先下载到本地（带进度），完成后再弹分享面板
 * 3. 下载后将 localPath 回写到 state + AsyncStorage，后续都走本地缓存
 * 4. 弹窗始终等操作完成后再关闭，避免 iOS 视图控制器冲突
 */
import { useCallback } from 'react';
import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import { getCloudFileDownloadUrl } from '@/src/services/cloud/file';
import type { TransferTask } from '@/src/features/cloud/cloudConstants';
import type { useCloudModals } from './useCloudModals';

/**
 * 确保文件在本地可用：有缓存且文件存在则直接返回，否则重新下载
 */
async function ensureLocalFile(
  task: TransferTask,
  onProgress?: (pct: number) => void,
): Promise<string> {
  // 已有本地路径，验证文件是否还在
  if (task.localPath) {
    try {
      const info = await FileSystem.getInfoAsync(task.localPath);
      if (info.exists) return task.localPath;
    } catch {}
  }
  // 重新下载
  const url = getCloudFileDownloadUrl(task.fileId);
  const { getToken, getTenantId } = await import('@/src/store/auth');
  const { downloadFileInApp } = await import('@/src/platform/cloudDownload');
  const result = await downloadFileInApp(
    url, task.fileName, getToken(),
    onProgress
      ? (p) => {
          const pct = p.totalBytesExpectedToWrite > 0
            ? Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100)
            : 0;
          onProgress(pct);
        }
      : undefined,
    getTenantId(),
  );
  if (!result.ok) throw new Error(result.error);
  return result.localUri;
}

type TransferDetailDeps = {
  modals: ReturnType<typeof useCloudModals>;
  setTransferTasks: React.Dispatch<React.SetStateAction<TransferTask[]>>;
};

export function useCloudTransferDetail({ modals, setTransferTasks }: TransferDetailDeps) {
  const { t } = useTranslation();

  /** 回写 localPath 到内存状态（AsyncStorage 会自动同步） */
  const cacheLocalPath = useCallback((taskId: string, localPath: string) => {
    setTransferTasks((prev) =>
      prev.map((item) => (item.id === taskId ? { ...item, localPath } : item)),
    );
  }, [setTransferTasks]);

  const handleOpenWithThirdParty = useCallback(async (task: TransferTask, onProgress?: (pct: number) => void) => {
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloadedOpen'));
      return;
    }
    try {
      let localPath: string;
      if ((Platform as any).OS === 'harmony') {
        localPath = getCloudFileDownloadUrl(task.fileId);
      } else {
        localPath = await ensureLocalFile(task, onProgress);
        // 缓存路径（不影响当前操作，后台静默写入）
        if (localPath !== task.localPath) {
          cacheLocalPath(task.id, localPath);
        }
      }
      // 先关弹窗，再弹分享面板（保证视图控制器切换完成）
      modals.closeTransferDetail();
      // 等 Modal 完成卸载，避免 iOS 视图控制器冲突
      await new Promise<void>((r) => setTimeout(r, 100));
      const { shareDownloadedFile } = await import('@/src/platform/cloudDownload');
      await shareDownloadedFile(localPath);
    } catch (e) {
      modals.closeTransferDetail();
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.fileNotDownloadedOpen'));
    }
  }, [modals, t, cacheLocalPath]);

  const handleSaveToAlbum = useCallback(async (task: TransferTask, onProgress?: (pct: number) => void) => {
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloaded'));
      return;
    }
    try {
      let localPath: string;
      if ((Platform as any).OS === 'harmony') {
        const url = getCloudFileDownloadUrl(task.fileId);
        const { getToken, getTenantId } = await import('@/src/store/auth');
        const { downloadFileInApp } = await import('@/src/platform/cloudDownload');
        const result = await downloadFileInApp(url, task.fileName, getToken(), undefined, getTenantId());
        if (!result.ok) throw new Error(result.error);
        localPath = result.localUri;
      } else {
        localPath = await ensureLocalFile(task, onProgress);
        if (localPath !== task.localPath) {
          cacheLocalPath(task.id, localPath);
        }
      }
      const MediaLibrary = await import('expo-media-library');
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        throw new Error(t('cloud.albumPermissionDenied'));
      }
      await MediaLibrary.createAssetAsync(localPath);
      modals.closeTransferDetail();
      Alert.alert(t('common.success'), t('cloud.savedToAlbum'));
    } catch (e) {
      modals.closeTransferDetail();
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.saveFailed'));
    }
  }, [modals, t, cacheLocalPath]);

  return { handleOpenWithThirdParty, handleSaveToAlbum };
}
