/**
 * 云盘弹窗状态：加号菜单、新建文件夹、重命名、分享配置、操作表、传输详情
 */
import { useState, useCallback } from 'react';
import type { CloudShareVO } from '@/src/services/cloud/share';
import type { CloudFileVO } from '@/src/services/cloud/types';
import type { TransferTask } from '@/src/features/cloud/cloudConstants';

export type ActionSheetButton = {
  text: string;
  icon?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress: () => void;
};

export type ActionSheetState = {
  title: string;
  titleIcon?: string;
  titleIconColor?: string;
  buttons: ActionSheetButton[];
};

export function useCloudModals() {
  const [plusMenuVisible, setPlusMenuVisible] = useState(false);
  const [newFolderVisible, setNewFolderVisible] = useState(false);
  const [renameVisible, setRenameVisible] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ type: 'file' | 'folder'; id: number; name: string } | null>(null);
  const [renameName, setRenameName] = useState('');
  const [shareConfigVisible, setShareConfigVisible] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ resourceType: 1 | 2; resourceId: number; name: string } | null>(null);
  const [shareResultVisible, setShareResultVisible] = useState(false);
  const [shareResult, setShareResult] = useState<CloudShareVO | null>(null);
  const [shareEditVisible, setShareEditVisible] = useState(false);
  const [shareEditTarget, setShareEditTarget] = useState<CloudShareVO | null>(null);
  const [actionSheet, setActionSheet] = useState<ActionSheetState | null>(null);
  const [transferDetailTask, setTransferDetailTask] = useState<TransferTask | null>(null);
  const [previewFile, setPreviewFile] = useState<CloudFileVO | null>(null);

  const openPlusMenu = useCallback(() => setPlusMenuVisible(true), []);
  const closePlusMenu = useCallback(() => setPlusMenuVisible(false), []);

  const openNewFolder = useCallback(() => {
    closePlusMenu();
    setNewFolderVisible(true);
  }, [closePlusMenu]);

  const closeNewFolder = useCallback(() => {
    setNewFolderVisible(false);
  }, []);

  const openRenameModal = useCallback((type: 'file' | 'folder', id: number, name: string) => {
    setRenameTarget({ type, id, name });
    setRenameName(name);
    setRenameVisible(true);
  }, []);

  const closeRenameModal = useCallback(() => {
    setRenameVisible(false);
    setRenameTarget(null);
    setRenameName('');
  }, []);

  const openShareConfig = useCallback((resourceType: 1 | 2, resourceId: number, name: string) => {
    setShareTarget({ resourceType, resourceId, name });
    setShareConfigVisible(true);
  }, []);

  const closeShareConfig = useCallback(() => {
    setShareConfigVisible(false);
    setShareTarget(null);
  }, []);

  const openShareResult = useCallback((result: CloudShareVO) => {
    setShareResult(result);
    setShareResultVisible(true);
  }, []);

  const closeShareResult = useCallback(() => {
    setShareResultVisible(false);
    setShareResult(null);
  }, []);

  const openShareEdit = useCallback((share: CloudShareVO) => {
    setShareEditTarget(share);
    setShareEditVisible(true);
  }, []);

  const closeShareEdit = useCallback(() => {
    setShareEditVisible(false);
    setShareEditTarget(null);
  }, []);

  const showTransferTaskDetail = useCallback((task: TransferTask) => {
    setTransferDetailTask(task);
  }, []);

  const closeTransferDetail = useCallback(() => {
    setTransferDetailTask(null);
  }, []);

  const openFilePreview = useCallback((file: CloudFileVO) => {
    setPreviewFile(file);
  }, []);

  const closeFilePreview = useCallback(() => {
    setPreviewFile(null);
  }, []);

  return {
    plusMenuVisible,
    setPlusMenuVisible,
    openPlusMenu,
    closePlusMenu,
    newFolderVisible,
    setNewFolderVisible,
    openNewFolder,
    closeNewFolder,
    renameVisible,
    renameTarget,
    renameName,
    setRenameName,
    openRenameModal,
    closeRenameModal,
    shareConfigVisible,
    shareTarget,
    openShareConfig,
    closeShareConfig,
    shareResultVisible,
    shareResult,
    openShareResult,
    closeShareResult,
    shareEditVisible,
    shareEditTarget,
    openShareEdit,
    closeShareEdit,
    actionSheet,
    setActionSheet,
    transferDetailTask,
    showTransferTaskDetail,
    closeTransferDetail,
    previewFile,
    openFilePreview,
    closeFilePreview,
  };
}
