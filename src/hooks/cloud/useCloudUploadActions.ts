/**
 * 云盘上传操作：选择文件/照片上传
 */
import React, { useCallback, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { isUnauthorizedError } from '@/src/services/api';
import { directUploadCloudFileWithProgress } from '@/src/services/cloud/file';
import type { UploadTask } from '@/src/features/cloud/cloudConstants';

type UseCloudUploadActionsParams = {
  folderId: number | null;
  spaceType: number;
  loadContent: () => Promise<void>;
  setUploadTasks: React.Dispatch<React.SetStateAction<UploadTask[]>>;
  setTransferSubTab: (t: 'download' | 'upload') => void;
  uploadTaskIdRef: React.MutableRefObject<number>;
  uploadProgress: { done: number; total: number; pct: number } | null;
  setUploadProgress: (p: { done: number; total: number; pct: number } | null) => void;
  closePlusMenu: () => void;
  setTopTab: (t: 'files' | 'shares' | 'transfer' | 'recycle') => void;
};

export function useCloudUploadActions(params: UseCloudUploadActionsParams) {
  const { t } = useTranslation();
  const documentPickerInProgress = useRef(false);
  const isMounted = useRef(true);

  React.useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const onUploadFile = useCallback(async () => {
    const { folderId, spaceType, loadContent, setUploadTasks, setTransferSubTab, uploadTaskIdRef, uploadProgress, setUploadProgress, closePlusMenu, setTopTab } = params;
    if (documentPickerInProgress.current || uploadProgress) return;
    documentPickerInProgress.current = true;
    try {
      let result: Awaited<ReturnType<typeof DocumentPicker.getDocumentAsync>> | null = null;
      try {
        result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      } catch (pickErr) {
        closePlusMenu();
        throw pickErr;
      }
      closePlusMenu();
      if (!result || result.canceled || !result.assets?.[0]) return;
      const a = result.assets[0];
      const fileName = a.name || 'file';
      const taskId = `ul-${++uploadTaskIdRef.current}`;
      const newTask: UploadTask = { id: taskId, fileName, status: 'uploading', progress: 0, addTime: Date.now() };
      setUploadTasks((prev) => [newTask, ...prev].slice(0, 50));
      setTopTab('transfer');
      setTransferSubTab('upload');
      setUploadProgress({ done: 0, total: 1, pct: 0 });
      try {
        const file = await directUploadCloudFileWithProgress({
          uri: a.uri,
          fileName,
          folderId,
          spaceType,
          onProgress: (loaded, total) => {
            const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
            setUploadProgress({ done: 0, total: 1, pct });
            setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t)));
          },
        }).then((r) => r.data);
        if (isMounted.current) {
          loadContent();
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'done', progress: 100, fileId: file?.id, fileSize: file?.size, createTime: file?.createTime ? new Date(file.createTime).getTime() : undefined, creator: file?.userName } : t)));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : t('cloud.uploadFailed');
        setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'failed', error: msg } : t)));
        throw err;
      }
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('cloud.uploadFailed'));
    } finally {
      documentPickerInProgress.current = false;
      setUploadProgress(null);
    }
  }, [params]);

  const onUploadPhoto = useCallback(async () => {
    const { folderId, spaceType, loadContent, setUploadTasks, setTransferSubTab, uploadTaskIdRef, uploadProgress, setUploadProgress, closePlusMenu, setTopTab } = params;
    closePlusMenu();
    if (uploadProgress) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('common.tip'), t('cloud.photoPermissionRequired'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 9,
        quality: 0.8,
        ...(Platform.OS === 'ios' && { presentationStyle: (ImagePicker as { UIImagePickerPresentationStyle?: { FULL_SCREEN?: number } }).UIImagePickerPresentationStyle?.FULL_SCREEN ?? 0 }),
      } as Parameters<typeof ImagePicker.launchImageLibraryAsync>[0]);
      const canceled = 'canceled' in result ? result.canceled : (result as { cancelled?: boolean }).cancelled;
      if (canceled || !result.assets?.length) return;
      const assets = result.assets;
      const total = assets.length;
      setUploadProgress({ done: 0, total, pct: 0 });
      for (let i = 0; i < assets.length; i++) {
        const a = assets[i] as { uri: string; fileName?: string };
        const fileName = a.fileName || `photo_${Date.now()}_${i}.jpg`;
        const taskId = `ul-${++uploadTaskIdRef.current}`;
        const newTask: UploadTask = { id: taskId, fileName, status: 'uploading', progress: 0, addTime: Date.now() };
        setUploadTasks((prev) => [newTask, ...prev].slice(0, 50));
        if (i === 0) { setTopTab('transfer'); setTransferSubTab('upload'); }
        try {
          const file = await directUploadCloudFileWithProgress({
            uri: a.uri,
            fileName,
            folderId,
            spaceType,
            onProgress: (loaded, totalBytes) => {
              const filePct = totalBytes > 0 ? Math.round((loaded / totalBytes) * 100) : 100;
              const overallPct = Math.round(((i + loaded / (totalBytes || 1)) / total) * 100);
              setUploadProgress({ done: i, total, pct: overallPct });
              setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, progress: filePct } : t)));
            },
          }).then((r) => r.data);
          setUploadProgress({ done: i + 1, total, pct: Math.round(((i + 1) / total) * 100) });
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'done', progress: 100, fileId: file?.id, fileSize: file?.size, createTime: file?.createTime ? new Date(file.createTime).getTime() : undefined, creator: file?.userName } : t)));
        } catch (err) {
          const msg = err instanceof Error ? err.message : t('cloud.uploadFailed');
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'failed', error: msg } : t)));
          throw err;
        }
      }
      if (isMounted.current) loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('cloud.uploadFailed'));
    } finally {
      setUploadProgress(null);
    }
  }, [params, t]);

  return { onUploadFile, onUploadPhoto };
}
