/**
 * 云盘文件/文件夹操作：下载、删除、重命名、操作表
 */
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isUnauthorizedError } from '@/src/services/api';
import * as CloudFolder from '@/src/services/cloud/folder';
import { deleteCloudFile, renameCloudFile, getCloudFileDownloadUrl } from '@/src/services/cloud/file';
import { downloadFileInApp } from '@/src/platform/cloudDownload';
import { getFileIcon } from '@/src/features/cloud/cloudUtils';
import type { CloudFolderVO, CloudFileVO } from '@/src/services/cloud/types';
import type { TransferTask } from '@/src/features/cloud/cloudConstants';
import type { useCloudModals } from './useCloudModals';
import type { useCloudTransfer } from './useCloudTransfer';
import type { useCloudFiles } from './useCloudFiles';

export function useCloudFileActions(
  files: ReturnType<typeof useCloudFiles>,
  modals: ReturnType<typeof useCloudModals>,
  transfer: ReturnType<typeof useCloudTransfer>,
  setTopTab: (tab: 'files' | 'shares' | 'transfer' | 'recycle') => void
) {
  const { t } = useTranslation();

  const handleDownloadFile = useCallback(async (f: CloudFileVO) => {
    const taskId = `dl-${f.id}-${++transfer.transferTaskIdRef.current}`;
    const newTask: TransferTask = { id: taskId, type: 'download', fileId: f.id, fileName: f.name, fileSize: f.size, status: 'downloading', progress: 0, addTime: Date.now(), creator: f.userName };
    transfer.setTransferTasks((prev) => [newTask, ...prev].slice(0, 50));
    setTopTab('transfer');
    transfer.setTransferSubTab('download');
    try {
      const url = getCloudFileDownloadUrl(f.id);
      const { getToken, getTenantId } = await import('@/src/store/auth');
      const token = getToken();
      const tenantId = getTenantId();
      const result = await downloadFileInApp(url, f.name, token, (p) => {
        const pct = p.totalBytesExpectedToWrite > 0 ? Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100) : 0;
        transfer.setTransferTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t)));
      }, tenantId);
      transfer.setTransferTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: result.ok ? 'done' : 'failed', progress: result.ok ? 100 : t.progress, localPath: result.ok ? result.localUri : undefined, error: result.ok ? undefined : result.error } : t)));
      if (!result.ok) Alert.alert(t('cloud.downloadFailed'), result.error);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('cloud.downloadFailed');
      transfer.setTransferTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'failed', error: msg } : t)));
      Alert.alert(t('common.tip'), t('cloud.downloadFailedNetwork'));
    }
  }, [transfer, setTopTab, t]);

  const handleDeleteFile = useCallback((f: CloudFileVO) => {
    Alert.alert(t('cloud.delete'), t('cloud.deleteConfirm', { name: f.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('cloud.delete'), style: 'destructive', onPress: async () => {
        try {
          await deleteCloudFile(f.id);
          files.loadContent();
        } catch (e) {
          if (isUnauthorizedError(e)) return;
          Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.deleteFailed'));
        }
      } },
    ]);
  }, [files, t]);

  const handleDeleteFolder = useCallback((f: CloudFolderVO) => {
    Alert.alert(t('cloud.delete'), t('cloud.deleteConfirm', { name: f.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('cloud.delete'), style: 'destructive', onPress: async () => {
        try {
          await CloudFolder.deleteCloudFolder(f.id);
          files.loadContent();
        } catch (e) {
          if (isUnauthorizedError(e)) return;
          Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.deleteFailed'));
        }
      } },
    ]);
  }, [files, t]);

  const showFileActions = useCallback((f: CloudFileVO) => {
    const close = () => modals.setActionSheet(null);
    modals.setActionSheet({
      title: f.name,
      titleIcon: getFileIcon(f.name).icon,
      titleIconColor: getFileIcon(f.name).color,
      buttons: [
        { text: t('cloud.download'), icon: 'download', onPress: () => { close(); handleDownloadFile(f); } },
        { text: t('cloud.share'), icon: 'share-alt', onPress: () => { close(); modals.openShareConfig(1, f.id, f.name); } },
        { text: t('cloud.rename'), icon: 'pencil', onPress: () => { close(); modals.openRenameModal('file', f.id, f.name); } },
        { text: t('cloud.delete'), icon: 'trash-o', style: 'destructive', onPress: () => { close(); handleDeleteFile(f); } },
      ],
    });
  }, [modals, handleDownloadFile, handleDeleteFile, t]);

  const showFolderActions = useCallback((f: CloudFolderVO) => {
    const close = () => modals.setActionSheet(null);
    modals.setActionSheet({
      title: f.name,
      titleIcon: 'folder',
      titleIconColor: '#8B7355',
      buttons: [
        { text: t('cloud.share'), icon: 'share-alt', onPress: () => { close(); modals.openShareConfig(2, f.id, f.name); } },
        { text: t('cloud.rename'), icon: 'pencil', onPress: () => { close(); modals.openRenameModal('folder', f.id, f.name); } },
        { text: t('cloud.delete'), icon: 'trash-o', style: 'destructive', onPress: () => { close(); handleDeleteFolder(f); } },
      ],
    });
  }, [modals, handleDeleteFolder, t]);

  return { handleDownloadFile, handleDeleteFile, handleDeleteFolder, showFileActions, showFolderActions };
}
