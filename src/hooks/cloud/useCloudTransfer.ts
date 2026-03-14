/**
 * 云盘传输：下载/上传任务、搜索、进度
 */
import { useState, useCallback, useRef } from 'react';
import { Keyboard } from 'react-native';
import type { TransferTask, UploadTask } from '@/src/features/cloud/cloudConstants';

export function useCloudTransfer() {
  const [transferSubTab, setTransferSubTab] = useState<'download' | 'upload'>('download');
  const [transferTasks, setTransferTasks] = useState<TransferTask[]>([]);
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [transferSearchKeyword, setTransferSearchKeyword] = useState('');
  const [transferSearchVisible, setTransferSearchVisible] = useState(false);
  const skipCloseOnBlurRef = useRef(false);
  const transferTaskIdRef = useRef(0);
  const uploadTaskIdRef = useRef(0);

  const openTransferSearch = useCallback(() => setTransferSearchVisible(true), []);
  const closeTransferSearch = useCallback(() => {
    Keyboard.dismiss();
    setTransferSearchKeyword('');
    setTransferSearchVisible(false);
  }, []);
  const handleTransferSearchBlur = useCallback(() => {
    const skip = skipCloseOnBlurRef.current;
    skipCloseOnBlurRef.current = false;
    if (!skip) closeTransferSearch();
  }, [closeTransferSearch]);

  const filteredTransferTasks = transferSearchKeyword.trim()
    ? transferTasks.filter((t) => t.fileName.toLowerCase().includes(transferSearchKeyword.trim().toLowerCase()))
    : transferTasks;
  const filteredUploadTasks = transferSearchKeyword.trim()
    ? uploadTasks.filter((t) => t.fileName.toLowerCase().includes(transferSearchKeyword.trim().toLowerCase()))
    : uploadTasks;

  return {
    transferSubTab,
    setTransferSubTab,
    transferTasks,
    setTransferTasks,
    uploadTasks,
    setUploadTasks,
    transferSearchKeyword,
    setTransferSearchKeyword,
    transferSearchVisible,
    openTransferSearch,
    closeTransferSearch,
    handleTransferSearchBlur,
    skipCloseOnBlurRef,
    filteredTransferTasks,
    filteredUploadTasks,
    transferTaskIdRef,
    uploadTaskIdRef,
  };
}
