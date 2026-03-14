/**
 * 云盘传输详情操作：用其他应用打开、保存到相册
 */
import { useCallback } from 'react';
import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getCloudFileDownloadUrl } from '@/src/services/cloud/file';
import type { TransferTask } from '@/src/features/cloud/cloudConstants';
import type { useCloudModals } from './useCloudModals';

export function useCloudTransferDetail(modals: ReturnType<typeof useCloudModals>) {
  const { t } = useTranslation();

  const handleOpenWithThirdParty = useCallback(async (task: TransferTask) => {
    modals.closeTransferDetail();
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloadedOpen'));
      return;
    }
    if ((Platform as any).OS === 'harmony') {
      const url = getCloudFileDownloadUrl(task.fileId);
      const { shareDownloadedFile } = await import('@/src/platform/cloudDownload');
      await shareDownloadedFile(url);
    } else if (task.localPath) {
      const { shareDownloadedFile } = await import('@/src/platform/cloudDownload');
      await shareDownloadedFile(task.localPath);
    } else {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloadedOpen'));
    }
  }, [modals, t]);

  const handleSaveToAlbum = useCallback(async (task: TransferTask) => {
    modals.closeTransferDetail();
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloaded'));
      return;
    }
    try {
      if ((Platform as any).OS === 'harmony') {
        const url = getCloudFileDownloadUrl(task.fileId);
        const { getToken, getTenantId } = await import('@/src/store/auth');
        const { downloadFileInApp } = await import('@/src/platform/cloudDownload');
        const result = await downloadFileInApp(url, task.fileName, getToken(), undefined, getTenantId());
        if (!result.ok) { Alert.alert(t('common.fail'), result.error); return; }
        const MediaLibrary = await import('expo-media-library');
        await MediaLibrary.createAssetAsync(result.localUri);
        Alert.alert(t('common.success'), t('cloud.savedToAlbum'));
      } else {
        if (!task.localPath) { Alert.alert(t('common.tip'), t('cloud.fileNotDownloaded')); return; }
        const MediaLibrary = await import('expo-media-library');
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') { Alert.alert(t('common.fail'), t('cloud.albumPermissionDenied')); return; }
        await MediaLibrary.createAssetAsync(task.localPath);
        Alert.alert(t('common.success'), t('cloud.savedToAlbum'));
      }
    } catch (e) {
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.saveFailed'));
    }
  }, [modals, t]);

  return { handleOpenWithThirdParty, handleSaveToAlbum };
}
