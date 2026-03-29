/**
 * 云盘传输：下载/上传任务、搜索、进度
 * 持久化策略：优先后端 API，API 不可用时回退 AsyncStorage 本地缓存
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import { Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserId } from '@/src/store/auth';
import type { TransferTask, UploadTask } from '@/src/features/cloud/cloudConstants';
import {
  createTransferRecord,
  getTransferRecordMyPage,
  clearTransferRecords,
  deleteTransferRecords,
} from '@/src/services/cloud/transfer';

const CACHE_DL_KEY = 'cloud_dl_cache_';
const CACHE_UL_KEY = 'cloud_ul_cache_';
const MAX_PERSISTED = 50;

function getCacheKeys() {
  const uid = getUserId() ?? 'anon';
  return { dlKey: `${CACHE_DL_KEY}${uid}`, ulKey: `${CACHE_UL_KEY}${uid}` };
}

async function loadCache<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

async function saveCache<T>(key: string, tasks: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(tasks.slice(0, MAX_PERSISTED)));
  } catch {}
}

function toBackendStatus(s: string): number {
  if (s === 'done') return 2;
  if (s === 'failed') return 3;
  return 1;
}

function persistRecord(
  type: 1 | 2, fileName: string, status: 'done' | 'failed',
  fileId?: number, fileSize?: number, error?: string,
) {
  createTransferRecord({
    type, fileName, fileId, fileSize,
    status: toBackendStatus(status), errorMsg: error,
  }).catch((e) => {
    if (__DEV__) console.warn('[CloudTransfer] persistRecord failed:', e?.message ?? e);
  });
}

export function useCloudTransfer() {
  const [transferSubTab, setTransferSubTab] = useState<'download' | 'upload'>('download');
  const [transferTasks, setTransferTasks] = useState<TransferTask[]>([]);
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [transferSearchKeyword, setTransferSearchKeyword] = useState('');
  const [transferSearchVisible, setTransferSearchVisible] = useState(false);
  const skipCloseOnBlurRef = useRef(false);
  const transferTaskIdRef = useRef(0);
  const uploadTaskIdRef = useRef(0);
  const loadedRef = useRef(false);
  const intentionalClearRef = useRef(false);

  // 初始化：优先 API，失败回退 AsyncStorage
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let dlList: TransferTask[] = [];
      let ulList: UploadTask[] = [];
      let fromApi = false;

      try {
        const [dlRes, ulRes] = await Promise.all([
          getTransferRecordMyPage({ pageNo: 1, pageSize: 50, type: 1 }),
          getTransferRecordMyPage({ pageNo: 1, pageSize: 50, type: 2 }),
        ]);
        if (cancelled) return;

        // 从本地缓存读取 localPath（后端不存客户端本地路径）
        const { dlKey } = getCacheKeys();
        const cachedDl = await loadCache<TransferTask>(dlKey);
        const localPathMap = new Map<number, string>();
        for (const t of cachedDl) {
          if (t.localPath && t.fileId) localPathMap.set(t.fileId, t.localPath);
        }

        dlList = (dlRes?.list || []).map((r: any) => ({
          id: `db-dl-${r.id}`, dbId: r.id, type: 'download' as const,
          fileId: r.fileId || 0, fileName: r.fileName, fileSize: r.fileSize,
          status: r.status === 3 ? ('failed' as const) : ('done' as const),
          error: r.errorMsg, addTime: new Date(r.createTime).getTime(),
          localPath: localPathMap.get(r.fileId || 0),
        }));
        ulList = (ulRes?.list || []).map((r: any) => ({
          id: `db-ul-${r.id}`, dbId: r.id,
          fileName: r.fileName, fileId: r.fileId, fileSize: r.fileSize,
          status: r.status === 3 ? ('failed' as const) : ('done' as const),
          error: r.errorMsg, addTime: new Date(r.createTime).getTime(),
          createTime: new Date(r.createTime).getTime(),
        }));
        fromApi = true;
      } catch {
        if (cancelled) return;
        // API 不可用，从本地缓存加载
        const { dlKey, ulKey } = getCacheKeys();
        const [cachedDl, cachedUl] = await Promise.all([
          loadCache<TransferTask>(dlKey),
          loadCache<UploadTask>(ulKey),
        ]);
        if (cancelled) return;
        // 标记中断的任务为失败
        dlList = cachedDl.map((t) =>
          t.status === 'downloading' || t.status === 'pending'
            ? { ...t, status: 'failed' as const, error: '下载中断' } : t
        );
        ulList = cachedUl.map((t) =>
          t.status === 'uploading'
            ? { ...t, status: 'failed' as const, error: '上传中断' } : t
        );
      }

      if (cancelled) return;
      setTransferTasks(dlList);
      setUploadTasks(ulList);
      if (dlList.length > 0) transferTaskIdRef.current = dlList.length;
      if (ulList.length > 0) uploadTaskIdRef.current = ulList.length;
      loadedRef.current = true;

      // API 成功后同步更新本地缓存
      if (fromApi) {
        const { dlKey, ulKey } = getCacheKeys();
        saveCache(dlKey, dlList);
        saveCache(ulKey, ulList);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // 内存变化时同步本地缓存（防止意外空数组覆盖已有数据）
  useEffect(() => {
    if (!loadedRef.current) return;
    if (transferTasks.length === 0 && !intentionalClearRef.current) return;
    intentionalClearRef.current = false;
    const { dlKey } = getCacheKeys();
    saveCache(dlKey, transferTasks);
  }, [transferTasks]);

  useEffect(() => {
    if (!loadedRef.current) return;
    if (uploadTasks.length === 0 && !intentionalClearRef.current) return;
    intentionalClearRef.current = false;
    const { ulKey } = getCacheKeys();
    saveCache(ulKey, uploadTasks);
  }, [uploadTasks]);

  const setTransferTasksWithPersist = useCallback(
    (updater: TransferTask[] | ((prev: TransferTask[]) => TransferTask[])) => {
      setTransferTasks((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (loadedRef.current) {
          for (const task of next) {
            if (task.status === 'done' || task.status === 'failed') {
              const old = prev.find((t) => t.id === task.id);
              if (old && (old.status === 'downloading' || old.status === 'pending')) {
                persistRecord(1, task.fileName, task.status, task.fileId, task.fileSize, task.error);
              }
            }
          }
        }
        return next;
      });
    }, [],
  );

  const setUploadTasksWithPersist = useCallback(
    (updater: UploadTask[] | ((prev: UploadTask[]) => UploadTask[])) => {
      setUploadTasks((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (loadedRef.current) {
          for (const task of next) {
            if (task.status === 'done' || task.status === 'failed') {
              const old = prev.find((t) => t.id === task.id);
              if (old && old.status === 'uploading') {
                persistRecord(2, task.fileName, task.status, task.fileId, task.fileSize, task.error);
              }
            }
          }
        }
        return next;
      });
    }, [],
  );

  const openTransferSearch = useCallback(() => setTransferSearchVisible(true), []);

  const clearTransferTasksAndPersist = useCallback(() => {
    intentionalClearRef.current = true;
    setTransferTasks([]);
    clearTransferRecords(1).catch(() => {});
  }, []);

  const clearUploadTasksAndPersist = useCallback(() => {
    intentionalClearRef.current = true;
    setUploadTasks([]);
    clearTransferRecords(2).catch(() => {});
  }, []);

  /** 删除指定下载记录 */
  const deleteTransferTasksByIds = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    const dbIds = ids
      .filter((id) => id.startsWith('db-dl-'))
      .map((id) => Number(id.replace('db-dl-', '')))
      .filter((n) => !isNaN(n));
    intentionalClearRef.current = true;
    setTransferTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
    if (dbIds.length > 0) deleteTransferRecords(dbIds).catch(() => {});
  }, []);

  /** 删除指定上传记录 */
  const deleteUploadTasksByIds = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    const dbIds = ids
      .filter((id) => id.startsWith('db-ul-'))
      .map((id) => Number(id.replace('db-ul-', '')))
      .filter((n) => !isNaN(n));
    intentionalClearRef.current = true;
    setUploadTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
    if (dbIds.length > 0) deleteTransferRecords(dbIds).catch(() => {});
  }, []);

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
    transferSubTab, setTransferSubTab,
    transferTasks, setTransferTasks: setTransferTasksWithPersist,
    uploadTasks, setUploadTasks: setUploadTasksWithPersist,
    transferSearchKeyword, setTransferSearchKeyword,
    transferSearchVisible,
    openTransferSearch, closeTransferSearch, handleTransferSearchBlur,
    skipCloseOnBlurRef,
    filteredTransferTasks, filteredUploadTasks,
    transferTaskIdRef, uploadTaskIdRef,
    clearTransferTasks: clearTransferTasksAndPersist,
    clearUploadTasks: clearUploadTasksAndPersist,
    deleteTransferTasksByIds,
    deleteUploadTasksByIds,
  };
}
