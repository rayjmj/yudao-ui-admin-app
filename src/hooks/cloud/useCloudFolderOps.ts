/**
 * 云盘文件夹操作：新建、重命名
 */
import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isUnauthorizedError } from '@/src/services/api';
import * as CloudFolder from '@/src/services/cloud/folder';
import { renameCloudFile } from '@/src/services/cloud/file';
import { SPACE_TYPE, VISIBLE_SCOPE } from '@/src/services/cloud/constants';
import type { CloudFolderCreateReqVO } from '@/src/services/cloud/types';
import type { useCloudModals } from './useCloudModals';
import type { useCloudFiles } from './useCloudFiles';

export function useCloudFolderOps(files: ReturnType<typeof useCloudFiles>, modals: ReturnType<typeof useCloudModals>) {
  const { t } = useTranslation();
  const [newFolderName, setNewFolderName] = useState('');
  const [visibleScope, setVisibleScope] = useState<number>(VISIBLE_SCOPE.ALL_DEPT);
  const [visibleUserIds, setVisibleUserIds] = useState<number[]>([]);

  const handleCreateFolder = useCallback(async () => {
    const name = newFolderName.trim();
    if (!name) { Alert.alert(t('common.tip'), t('cloud.enterFolderName')); return; }
    try {
      const createData: CloudFolderCreateReqVO = { name, parentId: files.folderId, spaceType: files.spaceType };
      if (files.spaceType === SPACE_TYPE.DEPARTMENT && files.folderId == null) {
        createData.visibleScope = visibleScope;
        if (visibleScope === VISIBLE_SCOPE.SPECIFIED) createData.visibleUserIds = visibleUserIds;
      }
      const id = await CloudFolder.createCloudFolder(createData);
      if (files.spaceType === SPACE_TYPE.DEPARTMENT && files.folderId == null && id && visibleScope !== VISIBLE_SCOPE.ALL_DEPT) {
        try {
          await CloudFolder.updateCloudFolderPermission({ id, visibleScope, visibleUserIds: visibleScope === VISIBLE_SCOPE.SPECIFIED ? visibleUserIds : undefined });
        } catch (_) {}
      }
      modals.closeNewFolder();
      setNewFolderName('');
      setVisibleScope(VISIBLE_SCOPE.ALL_DEPT);
      setVisibleUserIds([]);
      files.loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.createFailed'));
    }
  }, [newFolderName, files, visibleScope, visibleUserIds, modals, t]);

  const handleRenameSubmit = useCallback(async () => {
    if (!modals.renameTarget) return;
    const name = modals.renameName.trim();
    if (!name) { Alert.alert(t('common.tip'), t('cloud.enterNewName')); return; }
    try {
      if (modals.renameTarget.type === 'file') {
        await renameCloudFile({ id: modals.renameTarget.id, name });
      } else {
        await CloudFolder.updateCloudFolder({ id: modals.renameTarget.id, name });
      }
      modals.closeRenameModal();
      files.loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.renameFailed'));
    }
  }, [modals, files, t]);

  return {
    newFolderName, setNewFolderName, visibleScope, setVisibleScope, visibleUserIds, setVisibleUserIds,
    handleCreateFolder, handleRenameSubmit,
  };
}
