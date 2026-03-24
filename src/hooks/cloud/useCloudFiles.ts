/**
 * 云盘文件浏览：加载内容、面包屑、文件夹导航
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isUnauthorizedError } from '@/src/services/api';
import * as CloudFolder from '@/src/services/cloud/folder';
import type { CloudFolderVO, CloudFileVO } from '@/src/services/cloud/types';

export function useCloudFiles(spaceType: number, setSpaceType: (s: number) => void) {
  const { t } = useTranslation();
  const [folderId, setFolderId] = useState<number | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<CloudFolderVO[]>([]);
  const [folders, setFolders] = useState<CloudFolderVO[]>([]);
  const [files, setFiles] = useState<CloudFileVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const params: { spaceType: number; deptId?: number } = { spaceType };
      const data = await CloudFolder.getCloudFolderContent(folderId, params);
      setFolders(data.folders || []);
      setFiles(data.files || []);
      if (folderId != null) {
        const path = await CloudFolder.getCloudFolderPath(folderId);
        setBreadcrumb(path || []);
      } else {
        setBreadcrumb([]);
      }
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.loadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [spaceType, folderId, t]);

  // spaceType 或 folderId 变化时自动重新加载
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    loadContent();
  }, [loadContent]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadContent();
  }, [loadContent]);

  const handleFolderPress = useCallback((f: CloudFolderVO) => {
    setFolderId(f.id);
  }, []);

  const handleBreadcrumbPress = useCallback((index: number) => {
    if (index < 0) {
      setFolderId(null);
      return;
    }
    const item = breadcrumb[index];
    setFolderId(item?.id ?? null);
  }, [breadcrumb]);

  const setSpaceAndResetFolder = useCallback((space: number) => {
    setSpaceType(space);
    setFolderId(null);
  }, [setSpaceType]);

  return {
    spaceType,
    setSpaceType: setSpaceAndResetFolder,
    folderId,
    setFolderId,
    breadcrumb,
    folders,
    files,
    loading,
    refreshing,
    loadContent,
    onRefresh,
    handleFolderPress,
    handleBreadcrumbPress,
  };
}
