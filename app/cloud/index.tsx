/**
 * 企业云盘页（独立 Stack 页：左上角返回、无底部 tab）
 * 与 Web 端一致：我的云盘、部门云盘、企业空间、我的分享、回收站；右上角加号
 */
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Platform,
  Keyboard,
  Dimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { SPACE_TYPE, VISIBLE_SCOPE, formatFileSize } from '@/src/services/cloud/constants';
import * as CloudFolder from '@/src/services/cloud/folder';
import * as CloudShare from '@/src/services/cloud/share';
import * as CloudRecycle from '@/src/services/cloud/recycle';
import { directUploadCloudFileWithProgress, deleteCloudFile, renameCloudFile, getCloudFileDownloadUrl } from '@/src/services/cloud/file';
import { useCloudUpload } from '@/src/contexts/CloudUploadContext';
import { setStringAsync } from '@/src/platform/clipboard';
import { buildShareUrl } from '@/src/services/cloud/share';
import { downloadFileInApp, getDownloadMethodLabel } from '@/src/platform/cloudDownload';
import type { CloudFolderVO, CloudFileVO, CloudFolderCreateReqVO } from '@/src/services/cloud/types';
import type { CloudShareVO } from '@/src/services/cloud/share';
import type { CloudRecycleItemVO } from '@/src/services/cloud/recycle';

function fmtDate(s: string | number): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

/* ============== 顶部 Tab 定义 ============== */
type TopTab = 'files' | 'shares' | 'transfer' | 'recycle';

const TOP_TAB_KEYS: { key: TopTab; labelKey: string }[] = [
  { key: 'files', labelKey: 'cloud.tabFiles' },
  { key: 'transfer', labelKey: 'cloud.tabTransfer' },
  { key: 'shares', labelKey: 'cloud.tabShares' },
  { key: 'recycle', labelKey: 'cloud.tabRecycle' },
];

const SPACE_TAB_KEYS = [
  { key: SPACE_TYPE.PERSONAL, labelKey: 'cloud.spacePersonal' },
  { key: SPACE_TYPE.DEPARTMENT, labelKey: 'cloud.spaceDepartment' },
  { key: SPACE_TYPE.ENTERPRISE, labelKey: 'cloud.spaceEnterprise' },
];

const SHARE_STATUS_KEYS: Record<number, string> = { 1: 'cloud.shareStatusNormal', 2: 'cloud.shareStatusExpired', 3: 'cloud.shareStatusCancelled' };
const SHARE_STATUS_COLORS: Record<number, string> = { 1: '#52c41a', 2: '#faad14', 3: '#ff4d4f' };
const RESOURCE_TYPE_KEYS: Record<number, string> = { 1: 'cloud.resourceFile', 2: 'cloud.resourceFolder' };

/* ============== 文件图标映射 ============== */
const EXT_ICON_MAP: Record<string, { icon: string; color: string }> = {
  jpg: { icon: 'file-image-o', color: '#36cfc9' },
  jpeg: { icon: 'file-image-o', color: '#36cfc9' },
  png: { icon: 'file-image-o', color: '#36cfc9' },
  gif: { icon: 'file-image-o', color: '#36cfc9' },
  bmp: { icon: 'file-image-o', color: '#36cfc9' },
  svg: { icon: 'file-image-o', color: '#36cfc9' },
  webp: { icon: 'file-image-o', color: '#36cfc9' },
  heic: { icon: 'file-image-o', color: '#36cfc9' },
  heif: { icon: 'file-image-o', color: '#36cfc9' },
  pdf: { icon: 'file-pdf-o', color: '#ff4d4f' },
  doc: { icon: 'file-word-o', color: '#1890ff' },
  docx: { icon: 'file-word-o', color: '#1890ff' },
  xls: { icon: 'file-excel-o', color: '#52c41a' },
  xlsx: { icon: 'file-excel-o', color: '#52c41a' },
  csv: { icon: 'file-excel-o', color: '#52c41a' },
  ppt: { icon: 'file-powerpoint-o', color: '#fa8c16' },
  pptx: { icon: 'file-powerpoint-o', color: '#fa8c16' },
  zip: { icon: 'file-archive-o', color: '#faad14' },
  rar: { icon: 'file-archive-o', color: '#faad14' },
  '7z': { icon: 'file-archive-o', color: '#faad14' },
  tar: { icon: 'file-archive-o', color: '#faad14' },
  gz: { icon: 'file-archive-o', color: '#faad14' },
  mp3: { icon: 'file-audio-o', color: '#eb2f96' },
  wav: { icon: 'file-audio-o', color: '#eb2f96' },
  flac: { icon: 'file-audio-o', color: '#eb2f96' },
  aac: { icon: 'file-audio-o', color: '#eb2f96' },
  ogg: { icon: 'file-audio-o', color: '#eb2f96' },
  wma: { icon: 'file-audio-o', color: '#eb2f96' },
  mp4: { icon: 'file-video-o', color: '#722ed1' },
  avi: { icon: 'file-video-o', color: '#722ed1' },
  mov: { icon: 'file-video-o', color: '#722ed1' },
  mkv: { icon: 'file-video-o', color: '#722ed1' },
  wmv: { icon: 'file-video-o', color: '#722ed1' },
  flv: { icon: 'file-video-o', color: '#722ed1' },
  webm: { icon: 'file-video-o', color: '#722ed1' },
  js: { icon: 'file-code-o', color: '#597ef7' },
  ts: { icon: 'file-code-o', color: '#597ef7' },
  py: { icon: 'file-code-o', color: '#597ef7' },
  java: { icon: 'file-code-o', color: '#597ef7' },
  html: { icon: 'file-code-o', color: '#597ef7' },
  css: { icon: 'file-code-o', color: '#597ef7' },
  json: { icon: 'file-code-o', color: '#597ef7' },
  xml: { icon: 'file-code-o', color: '#597ef7' },
  txt: { icon: 'file-text-o', color: '#8c8c8c' },
  md: { icon: 'file-text-o', color: '#8c8c8c' },
  log: { icon: 'file-text-o', color: '#8c8c8c' },
};
const DEFAULT_FILE_ICON = { icon: 'file-o' as const, color: '#8c8c8c' };

function getFileIcon(fileName: string): { icon: string; color: string } {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return DEFAULT_FILE_ICON;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return EXT_ICON_MAP[ext] || DEFAULT_FILE_ICON;
}

/** 下载任务 */
type TransferTask = {
  id: string;
  type: 'download';
  fileId: number;
  fileName: string;
  fileSize?: number;
  status: 'pending' | 'downloading' | 'done' | 'failed';
  progress?: number;
  error?: string;
  localPath?: string;
  addTime: number;
  creator?: string;
};

/** 上传任务 */
type UploadTask = {
  id: string;
  fileName: string;
  status: 'uploading' | 'done' | 'failed';
  progress?: number;
  error?: string;
  addTime: number;
  fileId?: number;
  fileSize?: number;
  createTime?: number;
  creator?: string;
};

const TRANSFER_SUB_TAB_KEYS: { key: 'download' | 'upload'; labelKey: string }[] = [
  { key: 'download', labelKey: 'cloud.subTabDownload' },
  { key: 'upload', labelKey: 'cloud.subTabUpload' },
];

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'heic', 'heif', 'svg']);
const VIDEO_EXTS = new Set(['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm']);
function isMediaFile(fileName: string): boolean {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return false;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext);
}
function getExtFromName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toUpperCase();
}

export default function CloudScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const cloudUpload = useCloudUpload();

  /* ---- 顶部 Tab ---- */
  const [topTab, setTopTab] = useState<TopTab>('files');

  /* ---- 文件浏览状态 ---- */
  const [spaceType, setSpaceType] = useState<number>(SPACE_TYPE.PERSONAL);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<CloudFolderVO[]>([]);
  const [folders, setFolders] = useState<CloudFolderVO[]>([]);
  const [files, setFiles] = useState<CloudFileVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  /* ---- 分享列表状态 ---- */
  const [shares, setShares] = useState<CloudShareVO[]>([]);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [sharesRefreshing, setSharesRefreshing] = useState(false);

  /* ---- 回收站状态 ---- */
  const [recycleItems, setRecycleItems] = useState<CloudRecycleItemVO[]>([]);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [recycleRefreshing, setRecycleRefreshing] = useState(false);

  /* ---- 传输列表：下载任务、上传任务、子 Tab、搜索 ---- */
  const [transferSubTab, setTransferSubTab] = useState<'download' | 'upload'>('download');
  const [transferTasks, setTransferTasks] = useState<TransferTask[]>([]);
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [transferSearchKeyword, setTransferSearchKeyword] = useState('');
  const [transferSearchVisible, setTransferSearchVisible] = useState(false);
  const transferSkipCloseOnBlurRef = useRef(false);
  const transferTaskIdRef = useRef(0);
  const uploadTaskIdRef = useRef(0);

  const openTransferSearch = useCallback(() => setTransferSearchVisible(true), []);
  const closeTransferSearch = useCallback(() => {
    Keyboard.dismiss();
    setTransferSearchKeyword('');
    setTransferSearchVisible(false);
  }, []);
  const handleTransferSearchBlur = useCallback(() => {
    const skip = transferSkipCloseOnBlurRef.current;
    transferSkipCloseOnBlurRef.current = false;
    if (!skip) closeTransferSearch();
  }, [closeTransferSearch]);

  const filteredTransferTasks = React.useMemo(() => {
    const kw = transferSearchKeyword.trim().toLowerCase();
    if (!kw) return transferTasks;
    return transferTasks.filter((t) => t.fileName.toLowerCase().includes(kw));
  }, [transferTasks, transferSearchKeyword]);

  const filteredUploadTasks = React.useMemo(() => {
    const kw = transferSearchKeyword.trim().toLowerCase();
    if (!kw) return uploadTasks;
    return uploadTasks.filter((t) => t.fileName.toLowerCase().includes(kw));
  }, [uploadTasks, transferSearchKeyword]);

  /* ---- 上传进度（使用全局 Context，离页后不中断；无 Provider 时降级为本地 state）---- */
  const [localProgress, setLocalProgress] = useState<{ done: number; total: number; pct: number } | null>(null);
  const uploadProgress = cloudUpload?.progress ?? localProgress;
  const setUploadProgress = cloudUpload?.setProgress ?? setLocalProgress;
  const documentPickerInProgress = useRef(false);
  const isMounted = useRef(true);

  React.useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  /* ---- 新建文件夹弹窗 ---- */
  const [plusMenuVisible, setPlusMenuVisible] = useState(false);
  const [newFolderVisible, setNewFolderVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [visibleScope, setVisibleScope] = useState<number>(VISIBLE_SCOPE.ALL_DEPT);
  const [visibleUserIds, setVisibleUserIds] = useState<number[]>([]);

  /* ---- 重命名弹窗 ---- */
  const [renameVisible, setRenameVisible] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ type: 'file' | 'folder'; id: number; name: string } | null>(null);
  const [renameName, setRenameName] = useState('');

  /* ---- 文件搜索（当前目录内按名称过滤）---- */
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const skipCloseOnBlurRef = useRef(false); // 点击「清除」时设为 true，避免 onBlur 误关闭

  /* ---- 分享配置与结果弹窗 ---- */
  const [shareConfigVisible, setShareConfigVisible] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ resourceType: 1 | 2; resourceId: number; name: string } | null>(null);
  const [sharePasswordMode, setSharePasswordMode] = useState<'none' | 'random' | 'custom'>('none');
  const [sharePasswordCustom, setSharePasswordCustom] = useState('');
  const [shareExpire, setShareExpire] = useState<'forever' | '7' | '30'>('7');
  const [shareResultVisible, setShareResultVisible] = useState(false);
  const [shareResult, setShareResult] = useState<CloudShareVO | null>(null);
  const [shareCreating, setShareCreating] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<'link' | 'pwd' | 'all' | 'link_fail' | 'pwd_fail' | 'all_fail' | null>(null);

  /* ---- 操作弹窗（替代 Alert，支持点击空白关闭）---- */
  const [actionSheet, setActionSheet] = useState<{
    title: string;
    titleIcon?: string;
    titleIconColor?: string;
    buttons: Array<{ text: string; icon?: string; style?: 'default' | 'cancel' | 'destructive'; onPress: () => void }>;
  } | null>(null);

  /* ---- 下载记录详情弹窗 ---- */
  const [transferDetailTask, setTransferDetailTask] = useState<TransferTask | null>(null);

  /* ---- 分享列表：复制反馈、编辑弹窗 ---- */
  const [shareListCopyId, setShareListCopyId] = useState<number | null>(null);
  const [shareEditVisible, setShareEditVisible] = useState(false);
  const [shareEditTarget, setShareEditTarget] = useState<CloudShareVO | null>(null);
  const [shareEditPasswordMode, setShareEditPasswordMode] = useState<'none' | 'random' | 'custom'>('none');
  const [shareEditPasswordCustom, setShareEditPasswordCustom] = useState('');
  const [shareEditExpire, setShareEditExpire] = useState<'forever' | '7' | '30'>('7');
  const [shareUpdating, setShareUpdating] = useState(false);

  /* ============== 文件列表加载 ============== */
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
  }, [spaceType, folderId]);

  /* ============== 分享列表加载 ============== */
  const loadShares = useCallback(async () => {
    setSharesLoading(true);
    try {
      const data = await CloudShare.getCloudSharePage({ pageNo: 1, pageSize: 100 });
      setShares(data.list || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.loadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setSharesLoading(false);
      setSharesRefreshing(false);
    }
  }, []);

  /* ============== 回收站加载 ============== */
  const loadRecycle = useCallback(async () => {
    setRecycleLoading(true);
    try {
      const data = await CloudRecycle.getCloudRecycleList({ spaceType });
      setRecycleItems(data || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.loadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setRecycleLoading(false);
      setRecycleRefreshing(false);
    }
  }, [spaceType]);

  /* ============== 根据当前 Tab 加载数据 ============== */
  React.useEffect(() => {
    if (topTab === 'files') loadContent();
    else if (topTab === 'shares') loadShares();
    else if (topTab === 'transfer') { /* 传输列表使用本地 state，无需加载 */ }
    else if (topTab === 'recycle') loadRecycle();
  }, [topTab, loadContent, loadShares, loadRecycle]);

  /* 返回云盘页时刷新，确保离页期间完成的上传能显示 */
  const hasBlurred = useRef(false);
  useAppFocusEffect(useCallback(() => () => { hasBlurred.current = true; }, []));
  useAppFocusEffect(
    useCallback(() => {
      if (!hasBlurred.current) return;
      if (topTab === 'files') loadContent();
      else if (topTab === 'shares') loadShares();
      else if (topTab === 'transfer') { /* 传输列表无需刷新 */ }
      else if (topTab === 'recycle') loadRecycle();
    }, [topTab, loadContent, loadShares, loadRecycle])
  );

  /* ============== 上传/加号弹窗 ============== */
  const openPlusMenu = useCallback(() => {
    documentPickerInProgress.current = false; // 每次打开菜单时重置，避免卡住
    setPlusMenuVisible(true);
  }, []);
  const closePlusMenu = useCallback(() => setPlusMenuVisible(false), []);

  const openSearch = useCallback(() => setSearchVisible(true), []);
  const closeSearch = useCallback(() => {
    Keyboard.dismiss();
    setSearchKeyword('');
    setSearchVisible(false);
  }, []);
  const handleSearchBlur = useCallback(() => {
    const skip = skipCloseOnBlurRef.current;
    skipCloseOnBlurRef.current = false;
    if (!skip) closeSearch();
  }, [closeSearch]);

  const onUploadFile = useCallback(async () => {
    if (documentPickerInProgress.current || uploadProgress) return;
    documentPickerInProgress.current = true;
    try {
      // 先调起系统文件选择器（不关闭底部弹窗，避免 iOS 模态冲突导致 Different document picking）
      const pickOpts = { copyToCacheDirectory: true };
      let result: Awaited<ReturnType<typeof DocumentPicker.getDocumentAsync>> | null = null;
      try {
        result = await DocumentPicker.getDocumentAsync(pickOpts);
      } catch (pickErr) {
        closePlusMenu();
        throw pickErr;
      }
      closePlusMenu(); // 选择完成后关闭弹窗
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
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? {
            ...t,
            status: 'done' as const,
            progress: 100,
            fileId: file?.id,
            fileSize: file?.size,
            createTime: file?.createTime ? new Date(file.createTime).getTime() : undefined,
            creator: file?.userName,
          } : t)));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : t('cloud.uploadFailed');
        setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'failed' as const, error: msg } : t)));
        throw err;
      }
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.uploadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      documentPickerInProgress.current = false;
      setUploadProgress(null);
    }
  }, [closePlusMenu, folderId, spaceType, loadContent, uploadProgress]);

  const onUploadPhoto = useCallback(async () => {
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
        ...(Platform.OS === 'ios' && {
          presentationStyle: (ImagePicker as { UIImagePickerPresentationStyle?: { FULL_SCREEN?: number } }).UIImagePickerPresentationStyle?.FULL_SCREEN ?? 0,
        }),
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
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? {
            ...t,
            status: 'done' as const,
            progress: 100,
            fileId: file?.id,
            fileSize: file?.size,
            createTime: file?.createTime ? new Date(file.createTime).getTime() : undefined,
            creator: file?.userName,
          } : t)));
        } catch (err) {
          const msg = err instanceof Error ? err.message : t('cloud.uploadFailed');
          setUploadTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'failed' as const, error: msg } : t)));
          throw err;
        }
      }
      if (isMounted.current) loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.uploadFailed');
      Alert.alert(t('common.tip'), msg);
    } finally {
      setUploadProgress(null);
    }
  }, [closePlusMenu, folderId, spaceType, loadContent, uploadProgress]);

  const onNewFolder = useCallback(() => {
    closePlusMenu();
    setNewFolderVisible(true);
  }, [closePlusMenu]);

  /* ============== 文件 Tab 操作 ============== */
  const onRefreshFiles = () => { setRefreshing(true); loadContent(); };
  const handleFolderPress = (f: CloudFolderVO) => setFolderId(f.id);
  const handleBreadcrumbPress = (index: number) => {
    if (index < 0) { setFolderId(null); return; }
    const item = breadcrumb[index];
    setFolderId(item?.id ?? null);
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) { Alert.alert(t('common.tip'), t('cloud.enterFolderName')); return; }
    try {
      const createData: CloudFolderCreateReqVO = { name, parentId: folderId, spaceType };
      if (spaceType === SPACE_TYPE.DEPARTMENT && folderId == null) {
        createData.visibleScope = visibleScope;
        if (visibleScope === VISIBLE_SCOPE.SPECIFIED) createData.visibleUserIds = visibleUserIds;
      }
      const id = await CloudFolder.createCloudFolder(createData);
      if (spaceType === SPACE_TYPE.DEPARTMENT && folderId == null && id && visibleScope !== VISIBLE_SCOPE.ALL_DEPT) {
        try {
          await CloudFolder.updateCloudFolderPermission({
            id, visibleScope,
            visibleUserIds: visibleScope === VISIBLE_SCOPE.SPECIFIED ? visibleUserIds : undefined,
          });
        } catch (_) {}
      }
      setNewFolderVisible(false);
      setNewFolderName('');
      setVisibleScope(VISIBLE_SCOPE.ALL_DEPT);
      setVisibleUserIds([]);
      loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : t('cloud.createFailed');
      Alert.alert(t('common.fail'), msg);
    }
  };

  /* ============== 文件/文件夹行操作 ============== */
  const openShareConfig = useCallback((resourceType: 1 | 2, resourceId: number, name: string) => {
    setShareTarget({ resourceType, resourceId, name });
    setSharePasswordMode('none');
    setSharePasswordCustom('');
    setShareExpire('7');
    setShareConfigVisible(true);
  }, []);

  const closeShareConfig = useCallback(() => {
    setShareConfigVisible(false);
    setShareTarget(null);
  }, []);

  const getExpireTime = useCallback((key: 'forever' | '7' | '30'): string | undefined => {
    if (key === 'forever') return undefined;
    const d = new Date();
    const days = key === '7' ? 7 : 30;
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' 23:59:59';
  }, []);

  const handleShareCreate = useCallback(async () => {
    if (!shareTarget) return;
    let pwd: string | undefined;
    if (sharePasswordMode === 'random') pwd = String(Math.floor(1000 + Math.random() * 9000));
    else if (sharePasswordMode === 'custom' && sharePasswordCustom.trim()) pwd = sharePasswordCustom.trim();
    if (sharePasswordMode === 'custom') {
      if (!pwd) { Alert.alert(t('common.tip'), t('cloud.enterExtractCode')); return; }
      if (pwd.length < 4 || pwd.length > 6) { Alert.alert(t('common.tip'), t('cloud.extractCodeRule')); return; }
    }
    setShareCreating(true);
    try {
      const created = await CloudShare.createCloudShare({
        shareType: 2,
        resourceType: shareTarget.resourceType,
        resourceId: shareTarget.resourceId,
        password: pwd ?? undefined,
        expireTime: getExpireTime(shareExpire),
      });
      closeShareConfig();
      setShareResult({ ...created, password: created.password ?? pwd ?? null });
      setCopyFeedback(null);
      setShareResultVisible(true);
      loadShares();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.shareCreateFailed'));
    } finally {
      setShareCreating(false);
    }
  }, [shareTarget, sharePasswordMode, sharePasswordCustom, shareExpire, getExpireTime, closeShareConfig, loadShares]);

  const copyFailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* 复制分享链接：与「我的分享」列表的 handleCopyShareLinkFromList 使用完全相同的逻辑 */
  const copyShareLink = useCallback(async (share: CloudShareVO | null): Promise<boolean> => {
    if (!share?.shareCode) return false;
    try {
      await setStringAsync(buildShareUrl(share.shareCode));
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleCopyShareLink = useCallback(async (share: CloudShareVO | null) => {
    if (copyFeedback === 'link') return;
    const ok = await copyShareLink(share);
    if (ok) {
      setCopyFeedback('link');
    } else {
      setCopyFeedback('link_fail');
    }
    if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
    copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
  }, [copyFeedback, copyShareLink]);

  const handleCopyExtractCode = useCallback(async (share: CloudShareVO | null) => {
    const pwd = share?.password ?? '';
    if (!pwd || copyFeedback === 'pwd') return;
    try {
      await setStringAsync(pwd);
      setCopyFeedback('pwd');
      if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
      copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
    } catch {
      setCopyFeedback('pwd_fail');
      if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
      copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
    }
  }, [copyFeedback]);

  const handleCopyAll = useCallback(async (share: CloudShareVO | null) => {
    if (!share?.shareCode || copyFeedback === 'all') return;
    try {
      const link = buildShareUrl(share.shareCode);
      const text = share.password
        ? `${t('cloud.shareLinkPrefix')}${link}\n${t('cloud.extractCodePrefix')}${share.password}`
        : `${t('cloud.shareLinkPrefix')}${link}`;
      await setStringAsync(text);
      setCopyFeedback('all');
      if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
      copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
    } catch {
      setCopyFeedback('all_fail');
      if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
      copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setCopyFeedback(null); }, 2000);
    }
  }, [t, copyFeedback]);

  const openRenameModal = useCallback((type: 'file' | 'folder', id: number, name: string) => {
    setRenameTarget({ type, id, name });
    setRenameName(name);
    setRenameVisible(true);
  }, []);

  const handleRenameSubmit = useCallback(async () => {
    if (!renameTarget) return;
    const name = renameName.trim();
    if (!name) { Alert.alert(t('common.tip'), t('cloud.enterNewName')); return; }
    try {
      if (renameTarget.type === 'file') {
        await renameCloudFile({ id: renameTarget.id, name });
      } else {
        await CloudFolder.updateCloudFolder({ id: renameTarget.id, name });
      }
      setRenameVisible(false);
      setRenameTarget(null);
      setRenameName('');
      loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.renameFailed'));
    }
  }, [renameTarget, renameName, loadContent]);

  const handleDeleteFile = useCallback((f: CloudFileVO) => {
    Alert.alert(t('cloud.delete'), t('cloud.deleteConfirm', { name: f.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCloudFile(f.id);
            loadContent();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.deleteFailed'));
          }
        },
      },
    ]);
  }, [loadContent]);

  const handleDeleteFolder = useCallback((f: CloudFolderVO) => {
    Alert.alert(t('cloud.delete'), t('cloud.deleteConfirm', { name: f.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudFolder.deleteCloudFolder(f.id);
            loadContent();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.deleteFailed'));
          }
        },
      },
    ]);
  }, [loadContent]);

  const handleDownloadFile = useCallback(async (f: CloudFileVO) => {
    const taskId = `dl-${f.id}-${++transferTaskIdRef.current}`;
    const newTask: TransferTask = {
      id: taskId,
      type: 'download',
      fileId: f.id,
      fileName: f.name,
      fileSize: f.size,
      status: 'downloading',
      progress: 0,
      addTime: Date.now(),
      creator: f.userName,
    };
    setTransferTasks((prev) => [newTask, ...prev].slice(0, 50));
    setTopTab('transfer');
    setTransferSubTab('download');

    try {
      const url = getCloudFileDownloadUrl(f.id);
      const { getToken, getTenantId } = await import('@/src/store/auth');
      const token = getToken();
      const tenantId = getTenantId();

      const result = await downloadFileInApp(url, f.name, token, (p) => {
        const pct = p.totalBytesExpectedToWrite > 0
          ? Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100)
          : 0;
        setTransferTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t))
        );
      }, tenantId);

      setTransferTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: result.ok ? 'done' : 'failed',
                progress: result.ok ? 100 : t.progress,
                localPath: result.ok ? result.localUri : undefined,
                error: result.ok ? undefined : result.error,
              }
            : t
        )
      );
      if (!result.ok) {
        Alert.alert(t('cloud.downloadFailed'), result.error);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('cloud.downloadFailed');
      setTransferTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: 'failed' as const, error: msg } : t))
      );
      Alert.alert(t('common.tip'), t('cloud.downloadFailedNetwork'));
    }
  }, []);

  const showTransferTaskDetail = useCallback((task: TransferTask) => {
    setTransferDetailTask(task);
  }, []);

  const handleOpenWithThirdParty = useCallback(async (task: TransferTask) => {
    setTransferDetailTask(null);
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloadedOpen'));
      return;
    }
    if ((Platform as any).OS === 'harmony') {
      // 鸿蒙端 shim 不落盘，通过下载 URL 分享
      const url = getCloudFileDownloadUrl(task.fileId);
      const { shareDownloadedFile } = await import('@/src/platform/cloudDownload');
      await shareDownloadedFile(url);
    } else if (task.localPath) {
      const { shareDownloadedFile } = await import('@/src/platform/cloudDownload');
      await shareDownloadedFile(task.localPath);
    } else {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloadedOpen'));
    }
  }, [t]);

  const handleSaveToAlbum = useCallback(async (task: TransferTask) => {
    setTransferDetailTask(null);
    if (task.status !== 'done') {
      Alert.alert(t('common.tip'), t('cloud.fileNotDownloaded'));
      return;
    }
    try {
      if ((Platform as any).OS === 'harmony') {
        // 鸿蒙端：shim 中 localPath 不指向真实文件，需要重新下载后保存
        const url = getCloudFileDownloadUrl(task.fileId);
        const { getToken, getTenantId } = await import('@/src/store/auth');
        const token = getToken();
        const tenantId = getTenantId();
        const { downloadFileInApp } = await import('@/src/platform/cloudDownload');
        const result = await downloadFileInApp(url, task.fileName, token, undefined, tenantId);
        if (!result.ok) {
          Alert.alert(t('common.fail'), result.error);
          return;
        }
        const MediaLibrary = await import('expo-media-library');
        await MediaLibrary.createAssetAsync(result.localUri);
        Alert.alert(t('common.success'), t('cloud.savedToAlbum'));
      } else {
        if (!task.localPath) {
          Alert.alert(t('common.tip'), t('cloud.fileNotDownloaded'));
          return;
        }
        const MediaLibrary = await import('expo-media-library');
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(t('common.fail'), t('cloud.albumPermissionDenied'));
          return;
        }
        await MediaLibrary.createAssetAsync(task.localPath);
        Alert.alert(t('common.success'), t('cloud.savedToAlbum'));
      }
    } catch (e) {
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.saveFailed'));
    }
  }, [t]);

  const showFileActions = useCallback((f: CloudFileVO) => {
    const close = () => setActionSheet(null);
    const buttons = [
      { text: t('cloud.download'), icon: 'download', onPress: () => { close(); handleDownloadFile(f); } },
      { text: t('cloud.share'), icon: 'share-alt', onPress: () => { close(); openShareConfig(1, f.id, f.name); } },
      { text: t('cloud.rename'), icon: 'pencil', onPress: () => { close(); openRenameModal('file', f.id, f.name); } },
      { text: t('cloud.delete'), icon: 'trash-o', style: 'destructive' as const, onPress: () => { close(); handleDeleteFile(f); } },
    ];
    const fi = getFileIcon(f.name);
    setActionSheet({ title: f.name, titleIcon: fi.icon, titleIconColor: fi.color, buttons });
  }, [openShareConfig, handleDownloadFile, openRenameModal, handleDeleteFile]);

  const showFolderActions = useCallback((f: CloudFolderVO) => {
    const close = () => setActionSheet(null);
    const buttons = [
      { text: t('cloud.share'), icon: 'share-alt', onPress: () => { close(); openShareConfig(2, f.id, f.name); } },
      { text: t('cloud.rename'), icon: 'pencil', onPress: () => { close(); openRenameModal('folder', f.id, f.name); } },
      { text: t('cloud.delete'), icon: 'trash-o', style: 'destructive' as const, onPress: () => { close(); handleDeleteFolder(f); } },
    ];
    setActionSheet({ title: f.name, titleIcon: 'folder', titleIconColor: '#8B7355', buttons });
  }, [openShareConfig, openRenameModal, handleDeleteFolder]);

  /* ============== 分享 Tab 操作 ============== */
  const onRefreshShares = () => { setSharesRefreshing(true); loadShares(); };

  /* 与分享弹窗共用同一复制逻辑 copyShareLink */
  const handleCopyShareLinkFromList = useCallback(async (share: CloudShareVO) => {
    if (!share.shareCode) return;
    const ok = await copyShareLink(share);
    if (ok) {
      setShareListCopyId(share.id);
    } else {
      setShareListCopyId(-share.id);
    }
    if (copyFailTimer.current) clearTimeout(copyFailTimer.current);
    copyFailTimer.current = setTimeout(() => { copyFailTimer.current = null; setShareListCopyId(null); }, 2000);
  }, [copyShareLink]);

  const openShareEdit = useCallback((share: CloudShareVO) => {
    setShareEditTarget(share);
    setShareEditPasswordMode(share.password ? 'custom' : 'none');
    setShareEditPasswordCustom(share.password ?? '');
    if (!share.expireTime) {
      setShareEditExpire('forever');
    } else {
      const exp = new Date(share.expireTime).getTime();
      const now = Date.now();
      const days = Math.ceil((exp - now) / (24 * 3600 * 1000));
      setShareEditExpire(days > 20 ? '30' : days > 2 ? '7' : 'forever');
    }
    setShareEditVisible(true);
  }, []);

  const closeShareEdit = useCallback(() => {
    setShareEditVisible(false);
    setShareEditTarget(null);
  }, []);

  const handleShareUpdate = useCallback(async () => {
    if (!shareEditTarget) return;
    let pwd: string | null | undefined;
    if (shareEditPasswordMode === 'none') pwd = null;
    else if (shareEditPasswordMode === 'random') pwd = String(Math.floor(1000 + Math.random() * 9000));
    else if (shareEditPasswordMode === 'custom' && shareEditPasswordCustom.trim()) pwd = shareEditPasswordCustom.trim();
    if (shareEditPasswordMode === 'custom') {
      if (!pwd) { Alert.alert(t('common.tip'), t('cloud.enterExtractCode')); return; }
      if (pwd.length < 4 || pwd.length > 6) { Alert.alert(t('common.tip'), t('cloud.extractCodeRule')); return; }
    }
    setShareUpdating(true);
    try {
      await CloudShare.updateCloudShare({
        id: shareEditTarget.id,
        password: pwd,
        expireTime: getExpireTime(shareEditExpire),
      });
      closeShareEdit();
      loadShares();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.editShareFailed'));
    } finally {
      setShareUpdating(false);
    }
  }, [shareEditTarget, shareEditPasswordMode, shareEditPasswordCustom, shareEditExpire, getExpireTime, closeShareEdit, loadShares]);

  const handleCancelShare = (share: CloudShareVO) => {
    if (share.status !== 1) return;
    Alert.alert(t('cloud.cancelShare'), t('cloud.cancelShareConfirm', { name: share.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudShare.cancelCloudShareById(share.id);
            loadShares();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  };

  /* ============== 回收站 Tab 操作 ============== */
  const onRefreshRecycle = () => { setRecycleRefreshing(true); loadRecycle(); };

  const handleRestoreRecycle = (item: CloudRecycleItemVO) => {
    Alert.alert(t('cloud.restore'), t('cloud.restoreConfirm', { name: item.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.restore'),
        onPress: async () => {
          try {
            await CloudRecycle.restoreCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  };

  const handlePermanentDelete = (item: CloudRecycleItemVO) => {
    Alert.alert(t('cloud.permanentDelete'), t('cloud.permanentDeleteConfirm', { name: item.resourceName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cloud.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudRecycle.permanentDeleteCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert(t('common.fail'), e instanceof Error ? e.message : t('cloud.operateFailed'));
          }
        },
      },
    ]);
  };

  /* ============== 渲染 ============== */
  const kw = searchKeyword.trim().toLowerCase();
  const filteredFolders = kw ? folders.filter((f) => f.name.toLowerCase().includes(kw)) : folders;
  const filteredFiles = kw ? files.filter((f) => f.name.toLowerCase().includes(kw)) : files;
  const filesEmpty = !loading && filteredFolders.length === 0 && filteredFiles.length === 0;
  const sharesEmpty = !sharesLoading && shares.length === 0;
  const recycleEmpty = !recycleLoading && recycleItems.length === 0;

  return (
    <View style={styles.page}>
      {/* 安全区 + 自定义导航栏（与打卡/申请一致，无系统 header 白圈） */}
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('cloud.title')}</Text>
        <Pressable
          style={({ pressed }) => [styles.headerRight, pressed && styles.headerBtnPressed]}
          hitSlop={16}
          onPress={openPlusMenu}
        >
          <Text style={styles.headerRightIcon}>+</Text>
        </Pressable>
      </View>

      {/* ---- 顶部 Tab 栏 ---- */}
      <View style={styles.topTabs}>
        {TOP_TAB_KEYS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.topTab, topTab === tab.key && styles.topTabActive]}
            onPress={() => setTopTab(tab.key)}
          >
            <Text style={[styles.topTabText, topTab === tab.key && styles.topTabTextActive]}>
              {t(tab.labelKey)}
            </Text>
            {topTab === tab.key && <View style={styles.topTabIndicator} />}
          </Pressable>
        ))}
      </View>

      {/* ================== 文件 Tab ================== */}
      {topTab === 'files' && (
          <ScrollView
            style={styles.list}
            contentContainerStyle={filesEmpty ? styles.listEmpty : undefined}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefreshFiles} />}
            keyboardShouldPersistTaps="always"
          >
          {/* 空间切换 + 搜索按钮 */}
          <View style={styles.spaceTabs}>
            <View style={styles.spaceTabsLeft}>
              {SPACE_TAB_KEYS.map((tab) => (
                <Pressable
                  key={tab.key}
                  style={[styles.spaceTab, spaceType === tab.key && styles.spaceTabActive]}
                  onPress={() => { setSpaceType(tab.key); setFolderId(null); }}
                >
                  <Text style={[styles.spaceTabText, spaceType === tab.key && styles.spaceTabTextActive]}>
                    {t(tab.labelKey)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={({ pressed }) => [styles.searchBtn, pressed && styles.searchBtnPressed]}
              onPress={() => searchVisible ? closeSearch() : openSearch()}
              hitSlop={16}
              accessibilityLabel={t('cloud.searchFile')}
            >
              <IconFA name="search" size={rpx(30)} color={searchVisible ? '#1890ff' : Theme.textSecondary} />
            </Pressable>
          </View>

          {/* 搜索栏 */}
          {searchVisible && (
            <View style={styles.searchBar}>
              <SafeTextInput
                style={styles.searchInput}
                placeholder={t('cloud.searchPlaceholder')}
                placeholderTextColor={Theme.textPlaceholder}
                value={searchKeyword}
                onChangeText={setSearchKeyword}
                autoFocus={resolveAutoFocus(true)}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={closeSearch}
                onBlur={handleSearchBlur}
              />
              {searchKeyword.length > 0 && (
                <Pressable
                  onPressIn={() => { skipCloseOnBlurRef.current = true; }}
                  onPress={() => setSearchKeyword('')}
                  style={styles.searchClear}
                  hitSlop={8}
                >
                  <Text style={styles.searchClearText}>{t('cloud.clear')}</Text>
                </Pressable>
              )}
              <Pressable onPress={closeSearch} style={styles.searchClose} hitSlop={8}>
                <Text style={styles.searchClearText}>{t('common.close')}</Text>
              </Pressable>
            </View>
          )}

          {/* 面包屑 */}
          {breadcrumb.length > 0 && (
            <View style={styles.breadcrumb}>
              <Pressable onPress={() => handleBreadcrumbPress(-1)}>
                <Text style={styles.breadcrumbItem}>{t(SPACE_TAB_KEYS.find((tab) => tab.key === spaceType)?.labelKey ?? 'cloud.spacePersonal')}</Text>
              </Pressable>
              {breadcrumb.map((item, index) => (
                <React.Fragment key={item.id}>
                  <Text style={styles.breadcrumbSep}> / </Text>
                  <Pressable onPress={() => handleBreadcrumbPress(index)}>
                    <Text style={styles.breadcrumbItem}>{item.name}</Text>
                  </Pressable>
                </React.Fragment>
              ))}
            </View>
          )}

          {/* 文件列表 */}
            {loading ? (
              <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
            ) : filesEmpty ? (
              <View style={styles.emptyState}>
                <IconFA name="folder" size={rpx(80)} color={Theme.textPlaceholder} style={styles.emptyIcon} />
                <Text style={styles.emptyText}>{kw ? t('cloud.noMatchFileFolder') : t('cloud.noFiles')}</Text>
              </View>
            ) : (
              <>
                {filteredFolders.map((f) => (
                  <View key={'f-' + f.id} style={styles.row}>
                    <Pressable style={styles.rowMain} onPress={() => handleFolderPress(f)}>
                      <IconFA name="folder" size={rpx(40)} color="#8B7355" style={styles.rowIcon} />
                      <Text style={styles.rowName} numberOfLines={1}>{f.name}</Text>
                    </Pressable>
                    <Pressable style={styles.rowAction} onPress={() => showFolderActions(f)} hitSlop={12}>
                      <Text style={styles.rowActionMore}>⋯</Text>
                    </Pressable>
                  </View>
                ))}
                {filteredFiles.map((f) => {
                  const fi = getFileIcon(f.name);
                  return (
                    <View key={'file-' + f.id} style={styles.row}>
                      <Pressable style={styles.rowMain} onPress={() => showFileActions(f)}>
                        <IconFA name={fi.icon} size={rpx(40)} color={fi.color} style={styles.rowIcon} />
                        <Text style={styles.rowName} numberOfLines={1}>{f.name}</Text>
                        <Text style={styles.rowMeta}>{formatFileSize(f.size)}</Text>
                      </Pressable>
                      <Pressable style={styles.rowAction} onPress={() => showFileActions(f)} hitSlop={12}>
                        <Text style={styles.rowActionMore}>⋯</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>
      )}

      {/* ================== 我的分享 Tab ================== */}
      {topTab === 'shares' && (
        <ScrollView
          style={styles.list}
          contentContainerStyle={sharesEmpty ? styles.listEmpty : styles.shareListContent}
          refreshControl={<RefreshControl refreshing={sharesRefreshing} onRefresh={onRefreshShares} />}
        >
          {sharesLoading ? (
            <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
          ) : sharesEmpty ? (
            <View style={styles.emptyState}>
              <IconFA name="link" size={rpx(80)} color={Theme.textPlaceholder} style={styles.emptyIcon} />
              <Text style={styles.emptyText}>{t('cloud.noShares')}</Text>
            </View>
          ) : (
            <View style={styles.shareListWrap}>
              {shares.map((s) => (
                <View key={s.id}>
                  <View style={styles.shareCard}>
                    <View style={styles.shareCardLeft}>
                    <View style={styles.shareCardTop}>
                      <IconFA name={s.resourceType === 2 ? 'folder' : getFileIcon(s.resourceName).icon} size={rpx(40)} color={s.resourceType === 2 ? '#8B7355' : getFileIcon(s.resourceName).color} style={styles.shareCardIcon} />
                      <Text style={styles.shareCardName} numberOfLines={1}>{s.resourceName}</Text>
                    </View>
                    <View style={styles.shareCardMeta}>
                      <Text style={styles.shareCardMetaLine} numberOfLines={1}>
                        {t(RESOURCE_TYPE_KEYS[s.resourceType] || 'common.unknown')}
                        {' · '}
                        {t('cloud.viewCount', { n: s.viewCount })}
                        {' '}
                        {t('cloud.downloadCount', { n: s.downloadCount })}
                      </Text>
                      <Text style={styles.shareCardMetaLine} numberOfLines={1}>
                        {s.createTime ? fmtDate(s.createTime) : '—'}
                        {s.expireTime ? ` · ${t('cloud.expireAt', { date: fmtDate(s.expireTime) })}` : ` · ${t('cloud.validForever')}`}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.shareCardRight}>
                    <View style={[styles.shareCardBadge, { backgroundColor: SHARE_STATUS_COLORS[s.status] || '#999' }]}>
                      <Text style={styles.shareCardBadgeText}>{s.status in SHARE_STATUS_KEYS ? t(SHARE_STATUS_KEYS[s.status]) : t('common.unknown')}</Text>
                    </View>
                    {s.status !== 3 && (
                      <View style={styles.shareCardActions}>
                        <Pressable
                          style={styles.shareCardActionBtn}
                          onPress={() => handleCopyShareLinkFromList(s)}
                          accessibilityLabel={shareListCopyId === s.id ? t('cloud.copied') : shareListCopyId === -s.id ? t('cloud.copyFailed') : t('cloud.copyLink')}
                          accessibilityRole="button"
                        >
                          <IconFA name={shareListCopyId === s.id ? 'check' : 'copy'} size={rpx(36)} color={shareListCopyId === s.id ? Theme.primary : '#1890ff'} />
                        </Pressable>
                        {s.status === 1 && (
                          <>
                            <Pressable style={styles.shareCardActionBtn} onPress={() => openShareEdit(s)} accessibilityLabel={t('cloud.edit')} accessibilityRole="button">
                              <IconFA name="pencil" size={rpx(36)} color="#1890ff" />
                            </Pressable>
                            <Pressable style={styles.shareCardActionBtn} onPress={() => handleCancelShare(s)} accessibilityLabel={t('cloud.cancelShare')} accessibilityRole="button">
                              <IconFA name="trash-o" size={rpx(36)} color="#ff4d4f" />
                            </Pressable>
                          </>
                        )}
                      </View>
                    )}
                  </View>
                </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* ================== 传输列表 Tab（下载记录 / 上传记录 子 Tab）================== */}
      {topTab === 'transfer' && (
        <>
          {/* 子 Tab + 搜索按钮（与文件页一致） */}
          <View style={styles.spaceTabs}>
            <View style={styles.spaceTabsLeft}>
              {TRANSFER_SUB_TAB_KEYS.map((tab) => (
                <Pressable
                  key={tab.key}
                  style={[styles.spaceTab, transferSubTab === tab.key && styles.spaceTabActive]}
                  onPress={() => setTransferSubTab(tab.key)}
                >
                  <Text style={[styles.spaceTabText, transferSubTab === tab.key && styles.spaceTabTextActive]}>
                    {t(tab.labelKey)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={({ pressed }) => [styles.searchBtn, pressed && styles.searchBtnPressed]}
              onPress={() => transferSearchVisible ? closeTransferSearch() : openTransferSearch()}
              hitSlop={16}
              accessibilityLabel={t('cloud.searchTransfer')}
            >
              <IconFA name="search" size={rpx(30)} color={transferSearchVisible ? '#1890ff' : Theme.textSecondary} />
            </Pressable>
          </View>

          {/* 搜索栏（点击搜索图标后显示，与文件页一致） */}
          {transferSearchVisible && (
            <View style={styles.searchBar}>
              <SafeTextInput
                style={styles.searchInput}
                placeholder={t('cloud.searchFileName')}
                placeholderTextColor={Theme.textPlaceholder}
                value={transferSearchKeyword}
                onChangeText={setTransferSearchKeyword}
                autoFocus={resolveAutoFocus(true)}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={closeTransferSearch}
                onBlur={handleTransferSearchBlur}
              />
              {transferSearchKeyword.length > 0 && (
                <Pressable
                  onPressIn={() => { transferSkipCloseOnBlurRef.current = true; }}
                  onPress={() => setTransferSearchKeyword('')}
                  style={styles.searchClear}
                  hitSlop={8}
                >
                  <Text style={styles.searchClearText}>{t('cloud.clear')}</Text>
                </Pressable>
              )}
              <Pressable onPress={closeTransferSearch} style={styles.searchClose} hitSlop={8}>
                <Text style={styles.searchClearText}>{t('common.close')}</Text>
              </Pressable>
            </View>
          )}

          <ScrollView
            style={styles.list}
            contentContainerStyle={
              (transferSubTab === 'download' ? filteredTransferTasks.length === 0 : filteredUploadTasks.length === 0)
                ? styles.listEmpty
                : undefined
            }
            keyboardShouldPersistTaps="always"
          >
            {/* 保存至手机 */}
            {transferSubTab === 'download' && (
              <View style={[styles.transferSection, filteredTransferTasks.length === 0 && styles.transferSectionEmpty]}>
                {filteredTransferTasks.length === 0 ? (
                  <View style={styles.emptyState}>
                    <IconFA name="cloud-download" size={rpx(80)} color={Theme.textPlaceholder} style={styles.emptyIcon} />
                    <Text style={styles.emptyText}>{transferSearchKeyword ? t('cloud.noTransferRecord') : t('cloud.noDownloadRecord')}</Text>
                    {!transferSearchKeyword && (
                      <Text style={styles.transferHint}>{t('cloud.downloadRecordHint')}</Text>
                    )}
                  </View>
                ) : (
                  <>
                    {filteredTransferTasks.map((task: TransferTask) => {
                      const fi = getFileIcon(task.fileName);
                      return (
                        <View key={task.id} style={styles.row}>
                          <View style={styles.rowMain}>
                            {task.status === 'downloading' ? (
                              <ActivityIndicator size="small" color="#1890ff" style={styles.rowIcon} />
                            ) : (
                              <IconFA name={fi.icon} size={rpx(40)} color={fi.color} style={styles.rowIcon} />
                            )}
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.rowName} numberOfLines={1}>{task.fileName}</Text>
                              <Text style={styles.rowMeta}>
                                {fmtDate(task.addTime)}{task.fileSize != null ? `  ${formatFileSize(task.fileSize)}` : ''}
                              </Text>
                            </View>
                          </View>
                          {task.status === 'done' ? (
                            <Pressable style={styles.rowAction} onPress={() => showTransferTaskDetail(task)} hitSlop={12}>
                              <Text style={styles.rowActionMore}>⋯</Text>
                            </Pressable>
                          ) : task.status === 'downloading' ? (
                            <Text style={{ fontSize: rpx(22), color: '#1890ff', marginLeft: rpx(8) }}>
                              {task.progress != null ? `${task.progress}%` : t('cloud.downloading')}
                            </Text>
                          ) : (
                            <Text style={{ fontSize: rpx(22), color: '#ff4d4f', marginLeft: rpx(8) }}>{t('cloud.failed')}</Text>
                          )}
                        </View>
                      );
                    })}
                    <Pressable style={styles.transferClearBtn} onPress={() => setTransferTasks([])}>
                      <Text style={styles.transferClearText}>{t('cloud.clearRecord')}</Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

            {/* 上传记录 */}
            {transferSubTab === 'upload' && (
              <View style={[styles.transferSection, filteredUploadTasks.length === 0 && styles.transferSectionEmpty]}>
                {filteredUploadTasks.length === 0 ? (
                  <View style={styles.emptyState}>
                    <IconFA name="cloud-upload" size={rpx(80)} color={Theme.textPlaceholder} style={styles.emptyIcon} />
                    <Text style={styles.emptyText}>{transferSearchKeyword ? t('cloud.noUploadRecord') : t('cloud.noUploadHistory')}</Text>
                    {!transferSearchKeyword && (
                      <Text style={styles.transferHint}>{t('cloud.uploadRecordHint')}</Text>
                    )}
                  </View>
                ) : (
                  <>
                    <View style={styles.transferTableHeader}>
                      <Text style={[styles.transferColName, styles.transferHeaderText]}>{t('cloud.name')}</Text>
                      <Text style={[styles.transferColSize, styles.transferHeaderText]}>{t('cloud.size')}</Text>
                      <Text style={[styles.transferColTime, styles.transferHeaderText]}>{t('cloud.modifyTime')}</Text>
                      <Text style={[styles.transferColCreator, styles.transferHeaderText]}>{t('cloud.creator')}</Text>
                      <Text style={[styles.transferColAction, styles.transferHeaderText]}>{t('cloud.status')}</Text>
                    </View>
                    {filteredUploadTasks.map((task: UploadTask) => (
                      <View key={task.id} style={styles.transferTableRow}>
                        <View style={styles.transferColName}>
                          {task.status === 'uploading' ? (
                            <ActivityIndicator size="small" color="#1890ff" style={styles.transferRowIcon} />
                          ) : (
                            <IconFA
                              name={getFileIcon(task.fileName).icon}
                              size={rpx(32)}
                              color={getFileIcon(task.fileName).color}
                              style={styles.transferRowIcon}
                            />
                          )}
                          <Text style={styles.transferRowName} numberOfLines={1}>{task.fileName}</Text>
                        </View>
                        <Text style={styles.transferColSize} numberOfLines={1}>
                          {task.status === 'uploading' ? t('cloud.uploadingEllipsis') : (task.fileSize != null ? formatFileSize(task.fileSize) : '-')}
                        </Text>
                        <Text style={styles.transferColTime} numberOfLines={1}>
                          {task.createTime ? fmtDate(task.createTime) : fmtDate(task.addTime)}
                        </Text>
                        <Text style={styles.transferColCreator} numberOfLines={1}>
                          {task.creator || '-'}
                        </Text>
                        <View style={styles.transferColAction}>
                          <Text style={{ fontSize: rpx(22), color: task.status === 'uploading' ? '#1890ff' : task.status === 'done' ? '#52c41a' : '#ff4d4f' }}>
                            {task.status === 'uploading' ? t('cloud.uploading') : task.status === 'done' ? t('cloud.done') : t('cloud.failed')}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <Pressable style={styles.transferClearBtn} onPress={() => setUploadTasks([])}>
                      <Text style={styles.transferClearText}>{t('cloud.clearUploadRecord')}</Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* ================== 回收站 Tab ================== */}
      {topTab === 'recycle' && (
        <>
          {/* 回收站也按当前空间筛选 */}
          <View style={styles.spaceTabs}>
            {SPACE_TAB_KEYS.map((tab) => (
              <Pressable
                key={tab.key}
                style={[styles.spaceTab, spaceType === tab.key && styles.spaceTabActive]}
                onPress={() => setSpaceType(tab.key)}
              >
                <Text style={[styles.spaceTabText, spaceType === tab.key && styles.spaceTabTextActive]}>
                  {t(tab.labelKey)}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={recycleEmpty ? styles.listEmpty : undefined}
            refreshControl={<RefreshControl refreshing={recycleRefreshing} onRefresh={onRefreshRecycle} />}
          >
            {recycleLoading ? (
              <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
            ) : recycleEmpty ? (
              <View style={styles.emptyState}>
                <IconFA name="trash-o" size={rpx(80)} color={Theme.textPlaceholder} style={styles.emptyIcon} />
                <Text style={styles.emptyText}>{t('cloud.recycleEmpty')}</Text>
              </View>
            ) : (
              recycleItems.map((item) => (
                <View key={`${item.resourceType}-${item.resourceId}`} style={styles.recycleRow}>
                  <View style={styles.recycleInfo}>
                    <IconFA name={item.resourceType === 2 ? 'folder' : getFileIcon(item.resourceName).icon} size={rpx(40)} color={item.resourceType === 2 ? '#8B7355' : getFileIcon(item.resourceName).color} style={styles.rowIcon} />
                    <View style={styles.recycleTexts}>
                      <Text style={styles.rowName} numberOfLines={1}>{item.resourceName}</Text>
                      <Text style={styles.recycleMeta}>
                        {item.size > 0 ? formatFileSize(item.size) + ' · ' : ''}
                        {item.deletedTime ? fmtDate(item.deletedTime) : ''} {t('cloud.deleted')}
                        {item.deletedByName ? ` · ${item.deletedByName}` : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.recycleActions}>
                    <Pressable style={styles.recycleBtn} onPress={() => handleRestoreRecycle(item)}>
                      <Text style={styles.recycleBtnRestore}>{t('cloud.restore')}</Text>
                    </Pressable>
                    <Pressable style={styles.recycleBtn} onPress={() => handlePermanentDelete(item)}>
                      <Text style={styles.recycleBtnDelete}>{t('cloud.delete')}</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </>
      )}

      {/* 上传进度条已移至 CloudUploadContext，离页后仍显示 */}

      {/* =============== 上传加号弹窗 =============== */}
      <Modal visible={plusMenuVisible} transparent animationType="fade" onRequestClose={closePlusMenu}>
        <Pressable style={styles.uploadOverlay} onPress={closePlusMenu}>
          <Pressable style={[styles.uploadSheet, { paddingBottom: rpx(20) + insets.bottom }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.uploadHandle} />
            <View style={styles.uploadActions}>
              <Pressable style={styles.uploadActionItem} onPress={onNewFolder}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconFolder]}>
                  <IconFA name="folder" size={rpx(48)} color="#1890ff" />
                  <Text style={styles.uploadActionPlus}>+</Text>
                </View>
                <Text style={styles.uploadActionLabel}>{t('cloud.newFolder')}</Text>
              </Pressable>
              <Pressable style={styles.uploadActionItem} onPress={onUploadPhoto}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconPhoto]}>
                  <IconFA name="image" size={rpx(48)} color="#52c41a" />
                </View>
                <Text style={styles.uploadActionLabel}>{t('cloud.uploadPhoto')}</Text>
              </Pressable>
              <Pressable style={styles.uploadActionItem} onPress={onUploadFile}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconFile]}>
                  <IconFA name="file-o" size={rpx(48)} color="#1890ff" />
                </View>
                <Text style={styles.uploadActionLabel}>{t('cloud.uploadFile')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* =============== 操作弹窗（底部弹窗，文件名靠左，点击空白关闭）=============== */}
      {actionSheet && (
        <Modal visible transparent animationType="none" onRequestClose={() => setActionSheet(null)}>
          <Pressable style={styles.actionSheetOverlay} onPress={() => setActionSheet(null)}>
            <Pressable style={[styles.actionSheetSheet, { paddingBottom: rpx(24) + insets.bottom }]} onPress={(e) => e.stopPropagation()}>
              <View style={styles.uploadHandle} />
              <View style={styles.actionSheetHeader}>
                {actionSheet.titleIcon && (
                  <IconFA
                    name={actionSheet.titleIcon}
                    size={rpx(44)}
                    color={actionSheet.titleIconColor || '#8c8c8c'}
                    style={styles.actionSheetTitleIcon}
                  />
                )}
                <Text style={styles.actionSheetTitle} numberOfLines={2}>{actionSheet.title}</Text>
              </View>
              <View style={styles.actionSheetActions}>
                {actionSheet.buttons.map((btn, i) => {
                  const isDestructive = btn.style === 'destructive';
                  const iconColor = isDestructive ? '#ff4d4f' : '#333';
                  return (
                    <React.Fragment key={i}>
                      {i > 0 && <View style={styles.actionSheetDivider} />}
                      <Pressable
                        style={[styles.actionSheetBtn, isDestructive && styles.actionSheetBtnDestructive]}
                        onPress={btn.onPress}
                      >
                        {btn.icon && (
                          <IconFA name={btn.icon} size={rpx(36)} color={iconColor} style={styles.actionSheetBtnIcon} />
                        )}
                        <Text style={[styles.actionSheetBtnText, isDestructive && styles.actionSheetBtnTextDestructive]}>
                          {btn.text}
                        </Text>
                      </Pressable>
                    </React.Fragment>
                  );
                })}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* =============== 下载详情弹窗 =============== */}
      {transferDetailTask && (
        <Modal visible transparent animationType="none" onRequestClose={() => setTransferDetailTask(null)}>
          <Pressable style={styles.actionSheetOverlay} onPress={() => setTransferDetailTask(null)}>
            <Pressable style={[styles.actionSheetSheet, { paddingBottom: rpx(24) + insets.bottom }]} onPress={(e) => e.stopPropagation()}>
              <View style={styles.uploadHandle} />
              <View style={styles.transferDetailInfo}>
                <View style={styles.transferDetailRow}>
                  <Text style={styles.transferDetailLabel}>{t('cloud.name')}</Text>
                  <Text style={styles.transferDetailValue} numberOfLines={2}>{transferDetailTask.fileName}</Text>
                </View>
                <View style={styles.transferDetailRow}>
                  <Text style={styles.transferDetailLabel}>{t('cloud.extension')}</Text>
                  <Text style={styles.transferDetailValue}>{getExtFromName(transferDetailTask.fileName) || '-'}</Text>
                </View>
                <View style={styles.transferDetailRow}>
                  <Text style={styles.transferDetailLabel}>{t('cloud.location')}</Text>
                  <Text style={styles.transferDetailValue}>{t('cloud.localAlbum')}</Text>
                </View>
                <View style={styles.transferDetailRow}>
                  <Text style={styles.transferDetailLabel}>{t('cloud.size')}</Text>
                  <Text style={styles.transferDetailValue}>{transferDetailTask.fileSize != null ? formatFileSize(transferDetailTask.fileSize) : '-'}</Text>
                </View>
                <View style={styles.transferDetailRow}>
                  <Text style={styles.transferDetailLabel}>{t('cloud.downloadTime')}</Text>
                  <Text style={styles.transferDetailValue}>{fmtDate(transferDetailTask.addTime)}</Text>
                </View>
              </View>
              <View style={styles.actionSheetDivider} />
              <Pressable style={styles.transferDetailActionBtn} onPress={() => handleOpenWithThirdParty(transferDetailTask)}>
                <IconFA name="external-link" size={rpx(36)} color="#333" style={styles.actionSheetBtnIcon} />
                <Text style={styles.actionSheetBtnText}>{t('cloud.openWithThirdParty')}</Text>
              </Pressable>
              {isMediaFile(transferDetailTask.fileName) && (
                <>
                  <View style={styles.actionSheetDivider} />
                  <Pressable style={styles.transferDetailActionBtn} onPress={() => handleSaveToAlbum(transferDetailTask)}>
                    <IconFA name="picture-o" size={rpx(36)} color="#333" style={styles.actionSheetBtnIcon} />
                    <Text style={styles.actionSheetBtnText}>{t('cloud.saveToAlbum')}</Text>
                  </Pressable>
                </>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* =============== 分享配置弹窗 =============== */}
      {shareConfigVisible && shareTarget && (
        <Pressable style={styles.modalMask} onPress={closeShareConfig}>
          <Pressable style={[styles.modal, styles.shareModal]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.shareModalHeader}>
              <Text style={styles.shareModalTitle}>{t('cloud.createShare')}</Text>
              <Pressable onPress={closeShareConfig} hitSlop={12} style={styles.shareModalClose}>
                <Text style={styles.shareModalCloseText}>×</Text>
              </Pressable>
            </View>
            <View style={styles.shareFileCard}>
              <View style={styles.shareFileIconWrap}>
                <IconFA name={shareTarget.resourceType === 2 ? 'folder' : getFileIcon(shareTarget.name).icon} size={rpx(44)} color={shareTarget.resourceType === 2 ? '#8B7355' : getFileIcon(shareTarget.name).color} />
              </View>
              <Text style={styles.shareFileName} numberOfLines={2}>{shareTarget.name}</Text>
            </View>
            <View style={styles.shareInfoBox}>
              <View style={styles.shareInfoIconWrap}>
                <IconFA name="info-circle" size={rpx(28)} color="#1890ff" />
              </View>
              <Text style={styles.shareInfoText}>{t('cloud.shareInfoInternal')}</Text>
            </View>
            <Text style={styles.shareSectionLabel}>{t('cloud.extractCode')}</Text>
            <View style={styles.shareOptionGroup}>
              <Pressable style={[styles.shareOptionChip, sharePasswordMode === 'none' && styles.shareOptionChipActive]} onPress={() => setSharePasswordMode('none')}>
                <Text style={[styles.shareOptionChipText, sharePasswordMode === 'none' && styles.shareOptionChipTextActive]}>{t('cloud.noExtractCode')}</Text>
              </Pressable>
              <Pressable style={[styles.shareOptionChip, sharePasswordMode === 'random' && styles.shareOptionChipActive]} onPress={() => setSharePasswordMode('random')}>
                <Text style={[styles.shareOptionChipText, sharePasswordMode === 'random' && styles.shareOptionChipTextActive]}>{t('cloud.randomExtractCode')}</Text>
              </Pressable>
              <Pressable style={[styles.shareOptionChip, sharePasswordMode === 'custom' && styles.shareOptionChipActive]} onPress={() => setSharePasswordMode('custom')}>
                <Text style={[styles.shareOptionChipText, sharePasswordMode === 'custom' && styles.shareOptionChipTextActive]}>{t('cloud.custom')}</Text>
              </Pressable>
            </View>
            {sharePasswordMode === 'custom' && (
              <SafeTextInput
                style={styles.sharePasswordInput}
                placeholder={t('cloud.extractCodePlaceholder')}
                placeholderTextColor={Theme.textPlaceholder}
                value={sharePasswordCustom}
                onChangeText={setSharePasswordCustom}
                maxLength={6}
                keyboardType="default"
                autoCapitalize="none"
                autoCorrect={false}
              />
            )}
            <Text style={styles.shareSectionLabel}>{t('cloud.validity')}</Text>
            <View style={styles.shareOptionGroup}>
              {(['forever', '7', '30'] as const).map((k) => (
                <Pressable key={k} style={[styles.shareOptionChip, shareExpire === k && styles.shareOptionChipActive]} onPress={() => setShareExpire(k)}>
                  <Text style={[styles.shareOptionChipText, shareExpire === k && styles.shareOptionChipTextActive]}>
                    {k === 'forever' ? t('cloud.validityForever') : k === '7' ? t('cloud.validity7Days') : t('cloud.validity30Days')}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={[styles.shareCreateBtn, shareCreating && styles.shareCreateBtnDisabled]} onPress={handleShareCreate} disabled={shareCreating}>
              <Text style={styles.shareCreateBtnText}>{shareCreating ? t('cloud.creating') : t('cloud.createShare')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      )}

      {/* =============== 编辑分享弹窗 =============== */}
      {shareEditVisible && shareEditTarget && (
        <Pressable style={styles.modalMask} onPress={closeShareEdit}>
          <Pressable
            style={[styles.modal, styles.shareModal, { maxHeight: Dimensions.get('window').height * 0.88 }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.shareModalHeader}>
              <Text style={styles.shareModalTitle}>{t('cloud.editShare')}</Text>
              <Pressable onPress={closeShareEdit} hitSlop={12} style={styles.shareModalClose}>
                <Text style={styles.shareModalCloseText}>×</Text>
              </Pressable>
            </View>
            <ScrollView
              style={{ maxHeight: Dimensions.get('window').height * 0.7 }}
              contentContainerStyle={styles.shareModalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.shareFileCard}>
                <View style={styles.shareFileIconWrap}>
                  <IconFA name={shareEditTarget.resourceType === 2 ? 'folder' : getFileIcon(shareEditTarget.resourceName).icon} size={rpx(44)} color={shareEditTarget.resourceType === 2 ? '#8B7355' : getFileIcon(shareEditTarget.resourceName).color} />
                </View>
                <Text style={styles.shareFileName} numberOfLines={2}>{shareEditTarget.resourceName}</Text>
              </View>
              <Text style={styles.shareSectionLabel}>{t('cloud.extractCode')}</Text>
              <View style={styles.shareOptionGroup}>
                <Pressable style={[styles.shareOptionChip, shareEditPasswordMode === 'none' && styles.shareOptionChipActive]} onPress={() => setShareEditPasswordMode('none')}>
                  <Text style={[styles.shareOptionChipText, shareEditPasswordMode === 'none' && styles.shareOptionChipTextActive]}>{t('cloud.noExtractCode')}</Text>
                </Pressable>
                <Pressable style={[styles.shareOptionChip, shareEditPasswordMode === 'random' && styles.shareOptionChipActive]} onPress={() => setShareEditPasswordMode('random')}>
                  <Text style={[styles.shareOptionChipText, shareEditPasswordMode === 'random' && styles.shareOptionChipTextActive]}>{t('cloud.randomExtractCode')}</Text>
                </Pressable>
                <Pressable style={[styles.shareOptionChip, shareEditPasswordMode === 'custom' && styles.shareOptionChipActive]} onPress={() => setShareEditPasswordMode('custom')}>
                  <Text style={[styles.shareOptionChipText, shareEditPasswordMode === 'custom' && styles.shareOptionChipTextActive]}>{t('cloud.custom')}</Text>
                </Pressable>
              </View>
              {shareEditPasswordMode === 'custom' && (
                <SafeTextInput
                  style={styles.sharePasswordInput}
                  placeholder={t('cloud.extractCodePlaceholder')}
                  placeholderTextColor={Theme.textPlaceholder}
                  value={shareEditPasswordCustom}
                  onChangeText={setShareEditPasswordCustom}
                  maxLength={6}
                  keyboardType="default"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              )}
              <Text style={styles.shareSectionLabel}>{t('cloud.validity')}</Text>
              <View style={styles.shareOptionGroup}>
                {(['forever', '7', '30'] as const).map((k) => (
                  <Pressable key={k} style={[styles.shareOptionChip, shareEditExpire === k && styles.shareOptionChipActive]} onPress={() => setShareEditExpire(k)}>
                    <Text style={[styles.shareOptionChipText, shareEditExpire === k && styles.shareOptionChipTextActive]}>
                      {k === 'forever' ? t('cloud.validityForever') : k === '7' ? t('cloud.validity7Days') : t('cloud.validity30Days')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable style={[styles.shareCreateBtn, shareUpdating && styles.shareCreateBtnDisabled]} onPress={handleShareUpdate} disabled={shareUpdating}>
                <Text style={styles.shareCreateBtnText}>{shareUpdating ? t('cloud.saving') : t('cloud.save')}</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      )}

      {/* =============== 分享结果弹窗 =============== */}
      {shareResultVisible && shareResult && (
        <Pressable style={styles.modalMask} onPress={() => { setShareResultVisible(false); setShareResult(null); setCopyFeedback(null); }}>
          <Pressable style={[styles.modal, styles.shareModal, styles.shareResultModal]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.shareSuccessIconWrap}>
              <IconFA name="check-circle" size={rpx(64)} color={Theme.primary} />
            </View>
            <Text style={styles.shareResultTitle}>{t('cloud.shareCreateSuccess')}</Text>
            <View style={styles.shareFileCard}>
              <IconFA name={shareResult.resourceType === 2 ? 'folder' : getFileIcon(shareResult.resourceName).icon} size={rpx(32)} color={shareResult.resourceType === 2 ? '#8B7355' : getFileIcon(shareResult.resourceName).color} />
              <Text style={styles.shareFileName} numberOfLines={1}>{shareResult.resourceName}</Text>
            </View>
            <View style={styles.shareResultBlock}>
              <Text style={styles.shareResultLabel}>{t('cloud.shareLink')}</Text>
              <View style={styles.shareResultField}>
                <Text style={styles.shareResultValue} numberOfLines={1} ellipsizeMode="tail" selectable>{buildShareUrl(shareResult.shareCode)}</Text>
                <Pressable style={[styles.shareCopyBtn, copyFeedback === 'link' && styles.shareCopyBtnDone, copyFeedback === 'link' && styles.shareCopyBtnDisabled]} onPress={() => handleCopyShareLink(shareResult)} disabled={copyFeedback === 'link'}>
                  <Text style={styles.shareCopyText}>{copyFeedback === 'link' ? t('cloud.copied') : copyFeedback === 'link_fail' ? t('cloud.copyFailed') : t('cloud.copy')}</Text>
                </Pressable>
              </View>
            </View>
            {shareResult.password && (
              <View style={styles.shareResultBlock}>
                <Text style={styles.shareResultLabel}>{t('cloud.extractCode')}</Text>
                <View style={styles.shareResultField}>
                  <Text style={[styles.shareResultValue, styles.shareResultPwd]} selectable>{shareResult.password}</Text>
                  <Pressable style={[styles.shareCopyBtn, copyFeedback === 'pwd' && styles.shareCopyBtnDone, copyFeedback === 'pwd' && styles.shareCopyBtnDisabled]} onPress={() => handleCopyExtractCode(shareResult)} disabled={copyFeedback === 'pwd'}>
                    <Text style={styles.shareCopyText}>{copyFeedback === 'pwd' ? t('cloud.copied') : copyFeedback === 'pwd_fail' ? t('cloud.copyFailed') : t('cloud.copy')}</Text>
                  </Pressable>
                </View>
              </View>
            )}
            {shareResult.password && (
              <Pressable style={[styles.shareCopyAllBtn, copyFeedback === 'all' && styles.shareCopyBtnDone, copyFeedback === 'all' && styles.shareCopyBtnDisabled]} onPress={() => handleCopyAll(shareResult)} disabled={copyFeedback === 'all'}>
                <Text style={styles.shareCopyAllText}>{copyFeedback === 'all' ? t('cloud.copied') : copyFeedback === 'all_fail' ? t('cloud.copyFailed') : t('cloud.copyAll')}</Text>
              </Pressable>
            )}
            <View style={styles.shareResultActions}>
              <Pressable style={styles.shareResultBtnSecondary} onPress={() => { setShareResultVisible(false); setShareResult(null); setCopyFeedback(null); }}>
                <Text style={styles.shareResultBtnSecondaryText}>{t('common.close')}</Text>
              </Pressable>
              <Pressable style={styles.shareResultBtnPrimary} onPress={() => { setShareResultVisible(false); setShareResult(null); setCopyFeedback(null); setTopTab('shares'); }}>
                <Text style={styles.shareResultBtnPrimaryText}>{t('cloud.goToMyShares')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      )}

      {/* =============== 重命名弹窗 =============== */}
      {renameVisible && renameTarget && (
        <Modal visible transparent animationType="fade" onRequestClose={() => { setRenameVisible(false); setRenameTarget(null); setRenameName(''); }}>
          <Pressable style={styles.modalMask} onPress={() => { setRenameVisible(false); setRenameTarget(null); setRenameName(''); }}>
            <Pressable style={[styles.modal, styles.renameModal]} onPress={(e) => e.stopPropagation()}>
              <Text style={styles.renameModalTitle}>
                {renameTarget.type === 'file' ? t('cloud.renameFile') : t('cloud.renameFolder')}
              </Text>
              <Text style={styles.renameModalLabel}>{t('cloud.newName')}</Text>
              <SafeTextInput
                style={styles.renameModalInput}
                placeholder={t('cloud.newNamePlaceholder')}
                placeholderTextColor={Theme.textPlaceholder}
                value={renameName}
                onChangeText={setRenameName}
                autoFocus={resolveAutoFocus(true)}
              />
              <View style={styles.renameModalActions}>
                <Pressable style={styles.renameModalBtnSecondary} onPress={() => { setRenameVisible(false); setRenameTarget(null); setRenameName(''); }}>
                  <Text style={styles.renameModalBtnSecondaryText}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable style={styles.renameModalBtnPrimary} onPress={handleRenameSubmit}>
                  <Text style={styles.renameModalBtnPrimaryText}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* =============== 新建文件夹弹窗 =============== */}
      {newFolderVisible && (
        <View style={styles.modalMask}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{t('cloud.newFolder')}</Text>
            <Text style={styles.modalLabel}>{t('cloud.folderName')}</Text>
            <SafeTextInput
              style={styles.modalInput}
              placeholder={t('cloud.folderNamePlaceholder')}
              placeholderTextColor={Theme.textPlaceholder}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus={resolveAutoFocus(true)}
            />
            {spaceType === SPACE_TYPE.DEPARTMENT && folderId == null && (
              <>
                <Text style={styles.modalLabel}>{t('cloud.visibleScopeLabel')}</Text>
                <View style={styles.visibleScopeRow}>
                  {[VISIBLE_SCOPE.ALL_DEPT, VISIBLE_SCOPE.SPECIFIED, VISIBLE_SCOPE.SELF_ONLY].map((s) => (
                    <Pressable
                      key={s}
                      style={[styles.visibleScopeBtn, visibleScope === s && styles.visibleScopeBtnActive]}
                      onPress={() => setVisibleScope(s)}
                    >
                      <Text style={[styles.visibleScopeText, visibleScope === s && styles.visibleScopeTextActive]}>
                        {s === VISIBLE_SCOPE.ALL_DEPT ? t('cloud.visibleAllDept') : s === VISIBLE_SCOPE.SPECIFIED ? t('cloud.visibleSpecified') : t('cloud.visibleSelfOnly')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {visibleScope === VISIBLE_SCOPE.SPECIFIED && (
                  <Text style={styles.modalHint}>{t('cloud.visibleSpecifiedHint')}</Text>
                )}
              </>
            )}
            <View style={styles.modalActions}>
              <Pressable style={styles.modalBtn} onPress={() => { setNewFolderVisible(false); setNewFolderName(''); }}>
                <Text style={styles.modalBtnText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleCreateFolder}>
                <Text style={[styles.modalBtnText, styles.modalBtnTextPrimary]}>{t('common.confirm')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

/* ==================== 样式 ==================== */
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },

  /* 自定义导航栏（与打卡/申请一致） */
  safeTop: { backgroundColor: Theme.bgWhite },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 40, alignItems: 'flex-end', justifyContent: 'center' },
  headerBtnPressed: { opacity: 0.6 },
  headerRightIcon: { fontSize: 24, color: '#333' },

  /* 顶部 Tab */
  topTabs: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  topTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(22),
    position: 'relative',
  },
  topTabActive: {},
  topTabText: { fontSize: rpx(28), color: Theme.textSecondary },
  topTabTextActive: { color: '#1890ff' },
  topTabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: rpx(48),
    height: rpx(4),
    borderRadius: rpx(2),
    backgroundColor: '#1890ff',
  },

  /* 空间切换 */
  spaceTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(20),
    gap: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  spaceTabsLeft: { flex: 1, flexDirection: 'row', gap: rpx(24) },
  spaceTab: { paddingVertical: rpx(8), paddingHorizontal: rpx(16) },
  spaceTabActive: { backgroundColor: Theme.bgPage, borderRadius: rpx(8) },
  spaceTabText: { fontSize: rpx(26), color: Theme.textSecondary },
  spaceTabTextActive: { color: '#1890ff' },
  searchBtn: { paddingVertical: rpx(8), paddingLeft: rpx(8) },
  searchBtnPressed: { opacity: 0.6 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(12),
    gap: rpx(12),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  searchInput: {
    flex: 1,
    height: rpx(64),
    paddingHorizontal: rpx(20),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(8),
  },
  searchClear: { paddingVertical: rpx(8), paddingHorizontal: rpx(12) },
  searchClose: { paddingVertical: rpx(8), paddingHorizontal: rpx(12) },
  searchClearText: { fontSize: rpx(26), color: '#1890ff' },

  /* 面包屑 */
  breadcrumb: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: rpx(32),
    paddingVertical: rpx(16),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  breadcrumbItem: { fontSize: rpx(24), color: Theme.primaryBlue },
  breadcrumbSep: { fontSize: rpx(24), color: Theme.textSecondary },

  /* 通用列表 */
  list: { flex: 1, backgroundColor: Theme.bgWhite },
  listEmpty: { flex: 1 },
  loadingWrap: { paddingVertical: rpx(80), alignItems: 'center' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: rpx(120) },
  emptyIcon: { marginBottom: rpx(24), opacity: 0.6 },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },

  /* 传输列表 */
  transferSection: { paddingHorizontal: rpx(32), paddingTop: rpx(24) },
  transferSectionEmpty: { flex: 1 },
  transferSectionTitle: { fontSize: rpx(24), color: Theme.textPlaceholder, marginBottom: rpx(16) },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(16),
    paddingHorizontal: rpx(16),
    marginBottom: rpx(8),
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(12),
  },
  transferIcon: { width: rpx(40), marginRight: rpx(16), alignItems: 'center' },
  transferContent: { flex: 1, minWidth: 0 },
  transferName: { fontSize: rpx(28), color: Theme.textPrimary },
  transferMeta: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  transferProgress: {
    width: rpx(100),
    height: rpx(6),
    backgroundColor: '#e0e0e0',
    borderRadius: rpx(3),
    overflow: 'hidden',
  },
  transferProgressTrack: { height: '100%', backgroundColor: '#1890ff', borderRadius: rpx(3) },
  transferRemove: { paddingVertical: rpx(8), paddingHorizontal: rpx(12) },
  transferRemoveText: { fontSize: rpx(24), color: Theme.textSecondary },
  transferHint: { fontSize: rpx(24), color: Theme.textPlaceholder, marginTop: rpx(12) },
  transferClearBtn: { margin: rpx(32), paddingVertical: rpx(16), alignItems: 'center' },
  transferClearText: { fontSize: rpx(26), color: Theme.textSecondary },

  transferDetailInfo: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(12),
  },
  transferDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: rpx(10),
  },
  transferDetailLabel: {
    width: rpx(120),
    fontSize: rpx(26),
    color: Theme.textSecondary,
  },
  transferDetailValue: {
    flex: 1,
    fontSize: rpx(26),
    color: Theme.textPrimary,
  },
  transferDetailActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
  },

  transferTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  transferHeaderText: { fontSize: rpx(22), color: Theme.textPlaceholder },
  transferTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  transferColName: { flex: 2, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  transferColSize: { width: rpx(80), fontSize: rpx(24), color: Theme.textSecondary },
  transferColTime: { width: rpx(140), fontSize: rpx(24), color: Theme.textSecondary },
  transferColCreator: { width: rpx(80), fontSize: rpx(24), color: Theme.textSecondary },
  transferColAction: { width: rpx(70), alignItems: 'flex-end' },
  transferRowIcon: { marginRight: rpx(10) },
  transferRowName: { flex: 1, fontSize: rpx(26), color: Theme.textPrimary, minWidth: 0 },
  transferDownloadBtn: { paddingVertical: rpx(6), paddingHorizontal: rpx(8) },
  transferDownloadText: { fontSize: rpx(26), color: '#1890ff' },

  /* 文件行 */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  rowAction: { paddingLeft: rpx(16), paddingVertical: rpx(8) },
  rowActionMore: { fontSize: rpx(36), color: Theme.textPlaceholder },
  rowActionIcon: {},
  rowIcon: { marginRight: rpx(16) },
  rowName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '400' },
  rowMeta: { fontSize: rpx(22), color: Theme.textSecondary, marginLeft: rpx(8) },

  /* 分享列表（卡片式，多语言友好） */
  shareListContent: { paddingHorizontal: rpx(24), paddingTop: rpx(16), paddingBottom: rpx(32) },
  shareListWrap: { gap: rpx(16) },
  shareCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(24),
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 }, android: { elevation: 2 } }),
  },
  shareCardLeft: { flex: 1, minWidth: 0, marginRight: rpx(20) },
  shareCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rpx(10),
  },
  shareCardIcon: { marginRight: rpx(12) },
  shareCardName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  shareCardMeta: {},
  shareCardMetaLine: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    lineHeight: rpx(36),
    marginBottom: rpx(4),
  },
  shareCardRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  shareCardBadge: {
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(6),
    borderRadius: rpx(20),
    minWidth: rpx(64),
    alignItems: 'center',
    marginBottom: rpx(10),
  },
  shareCardBadgeText: { fontSize: rpx(22), color: '#fff', fontWeight: '500' },
  shareCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(16),
  },
  shareCardActionBtn: {
    padding: rpx(8),
    minWidth: rpx(44),
    minHeight: rpx(44),
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 回收站行 */
  recycleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  recycleInfo: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  recycleTexts: { flex: 1 },
  recycleMeta: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  recycleActions: { flexDirection: 'row', gap: rpx(20) },
  recycleBtn: { paddingVertical: rpx(10), paddingHorizontal: rpx(16) },
  recycleBtnRestore: { fontSize: rpx(26), color: Theme.primaryBlue },
  recycleBtnDelete: { fontSize: rpx(26), color: '#ff4d4f' },

  /* 新建文件夹弹窗 */
  modalMask: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rpx(40),
    zIndex: 1000,
  },
  modal: { backgroundColor: Theme.bgWhite, borderRadius: rpx(16), padding: rpx(32) },
  modalTitle: { fontSize: rpx(32), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(24) },
  /* 操作弹窗 - 底部弹窗，文件名靠左 */
  actionSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  actionSheetSheet: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: rpx(20),
    borderTopRightRadius: rpx(20),
    paddingTop: rpx(12),
    paddingHorizontal: rpx(24),
  },
  actionSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: rpx(16),
    paddingBottom: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  actionSheetTitleIcon: { marginRight: rpx(16) },
  actionSheetTitle: {
    flex: 1,
    fontSize: rpx(28),
    color: '#333',
    textAlign: 'left',
    fontWeight: '400',
  },
  actionSheetActions: { paddingVertical: rpx(8), alignItems: 'center' },
  actionSheetDivider: { width: '100%', height: StyleSheet.hairlineWidth, backgroundColor: Theme.border },
  actionSheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    paddingVertical: rpx(18),
    paddingHorizontal: rpx(24),
    borderRadius: rpx(12),
    backgroundColor: 'transparent',
  },
  actionSheetBtnIcon: { marginRight: rpx(16) },
  actionSheetBtnDestructive: { backgroundColor: 'transparent' },
  actionSheetBtnText: { fontSize: rpx(30), color: '#333', fontWeight: '400' },
  actionSheetBtnTextDestructive: { color: '#ff4d4f', fontWeight: '400' },
  modalLabel: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(8) },
  modalInput: {
    height: rpx(80),
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(24),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    marginBottom: rpx(20),
  },
  visibleScopeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(12), marginBottom: rpx(16) },
  visibleScopeBtn: { paddingVertical: rpx(12), paddingHorizontal: rpx(20), borderRadius: rpx(8), backgroundColor: Theme.bgPage },
  visibleScopeBtnActive: { backgroundColor: Theme.primary, opacity: 0.9 },
  visibleScopeText: { fontSize: rpx(24), color: Theme.textSecondary },
  visibleScopeTextActive: { color: '#fff' },
  modalHint: { fontSize: rpx(22), color: Theme.textPlaceholder, marginBottom: rpx(16) },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rpx(24), marginTop: rpx(16) },
  modalBtn: { paddingVertical: rpx(16), paddingHorizontal: rpx(32) },
  modalBtnPrimary: { backgroundColor: Theme.primary, borderRadius: rpx(8) },
  modalBtnText: { fontSize: rpx(28), color: Theme.textSecondary },
  modalBtnTextPrimary: { color: '#fff' },

  /* 重命名弹窗 - 商业化优化 */
  renameModal: {
    width: '100%',
    maxWidth: rpx(560),
    borderRadius: rpx(20),
    paddingHorizontal: rpx(36),
    paddingVertical: rpx(32),
    ...((Platform as any).OS === 'ios'
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 20 }
      : { elevation: 12 }),
  },
  renameModalTitle: { fontSize: rpx(34), fontWeight: '700', color: Theme.textPrimary, marginBottom: rpx(24) },
  renameModalLabel: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(10), fontWeight: '500' },
  renameModalInput: {
    height: rpx(88),
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(12),
    paddingHorizontal: rpx(24),
    fontSize: rpx(30),
    color: Theme.textPrimary,
    marginBottom: rpx(28),
    backgroundColor: Theme.bgPage,
  },
  renameModalActions: { flexDirection: 'row', gap: rpx(20), marginTop: rpx(8) },
  renameModalBtnSecondary: {
    flex: 1,
    paddingVertical: rpx(18),
    borderRadius: rpx(12),
    backgroundColor: Theme.bgPage,
    alignItems: 'center',
  },
  renameModalBtnSecondaryText: { fontSize: rpx(30), color: Theme.textSecondary, fontWeight: '500' },
  renameModalBtnPrimary: {
    flex: 1,
    paddingVertical: rpx(18),
    borderRadius: rpx(12),
    backgroundColor: Theme.primary,
    alignItems: 'center',
  },
  renameModalBtnPrimaryText: { fontSize: rpx(30), fontWeight: '600', color: '#fff' },

  /* 分享弹窗 */
  shareModal: {
    width: '100%',
    maxWidth: rpx(620),
    alignSelf: 'center',
    paddingHorizontal: rpx(36),
    paddingVertical: rpx(28),
    borderRadius: rpx(24),
    backgroundColor: Theme.bgWhite,
    ...(Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 24 }, android: { elevation: 12 } })),
  },
  shareModalScrollable: { flex: 1, minHeight: 0 },
  shareModalScroll: { flex: 1, minHeight: 0 },
  shareModalScrollContent: { paddingBottom: rpx(20) },
  shareModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rpx(20),
    paddingBottom: rpx(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  shareModalTitle: { fontSize: rpx(32), fontWeight: '600', color: Theme.textPrimary },
  shareModalClose: { width: rpx(48), height: rpx(48), alignItems: 'center', justifyContent: 'center', marginRight: rpx(-8) },
  shareModalCloseText: { fontSize: rpx(36), color: Theme.textSecondary, lineHeight: rpx(44) },
  shareFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(14),
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(20),
    backgroundColor: '#f8f9fa',
    borderRadius: rpx(12),
    marginBottom: rpx(20),
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  shareFileIconWrap: {
    width: rpx(52),
    height: rpx(52),
    borderRadius: rpx(10),
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 3 }, android: { elevation: 1 } }),
  },
  shareFileName: { flex: 1, fontSize: rpx(28), fontWeight: '600', color: Theme.textPrimary },
  shareInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(12),
    padding: rpx(16),
    backgroundColor: '#f0f7ff',
    borderRadius: rpx(12),
    marginBottom: rpx(20),
  },
  shareInfoIconWrap: { height: rpx(38), justifyContent: 'center' },
  shareInfoText: { flex: 1, fontSize: rpx(24), color: '#595959', lineHeight: rpx(36) },
  shareSectionLabel: { fontSize: rpx(24), fontWeight: '500', color: Theme.textSecondary, marginBottom: rpx(10) },
  shareOptionGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(10), marginBottom: rpx(18) },
  shareOptionChip: {
    paddingVertical: rpx(10),
    paddingHorizontal: rpx(20),
    borderRadius: rpx(8),
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  shareOptionChipActive: { backgroundColor: '#1890ff', borderColor: '#1890ff' },
  shareOptionChipText: { fontSize: rpx(24), color: Theme.textSecondary },
  shareOptionChipTextActive: { color: '#fff', fontWeight: '600' },
  sharePasswordInput: {
    height: rpx(80),
    marginBottom: rpx(16),
    paddingHorizontal: rpx(20),
    fontSize: rpx(26),
    color: Theme.textPrimary,
    backgroundColor: '#fafafa',
    borderRadius: rpx(10),
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  shareCreateBtn: {
    marginTop: rpx(8),
    paddingVertical: rpx(16),
    borderRadius: rpx(10),
    backgroundColor: Theme.primary,
    alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  shareCreateBtnDisabled: { opacity: 0.65 },
  shareCreateBtnText: { fontSize: rpx(28), fontWeight: '600', color: '#fff' },
  /* 分享结果弹窗 */
  shareResultModal: { alignItems: 'center' },
  shareSuccessIconWrap: { marginBottom: rpx(16) },
  shareResultTitle: { fontSize: rpx(32), fontWeight: '700', color: Theme.textPrimary, marginBottom: rpx(20) },
  shareResultBlock: { width: '100%', marginBottom: rpx(20) },
  shareResultLabel: { fontSize: rpx(24), color: Theme.textSecondary, marginBottom: rpx(8) },
  shareResultField: { flexDirection: 'row', alignItems: 'center', gap: rpx(12) },
  shareResultValue: { flex: 1, minWidth: 0, fontSize: rpx(24), color: Theme.textPrimary, lineHeight: rpx(36) },
  shareResultPwd: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', letterSpacing: 2, fontSize: rpx(28) },
  shareCopyBtn: { paddingVertical: rpx(10), paddingHorizontal: rpx(20), backgroundColor: '#1890ff', borderRadius: rpx(8), minWidth: rpx(80), alignItems: 'center' },
  shareCopyBtnDone: { backgroundColor: Theme.primary },
  shareCopyBtnDisabled: { opacity: 0.85 },
  shareCopyText: { fontSize: rpx(24), color: '#fff', fontWeight: '500' },
  shareCopyAllBtn: {
    width: '100%',
    paddingVertical: rpx(14),
    marginBottom: rpx(20),
    borderRadius: rpx(10),
    backgroundColor: '#e6f7ff',
    alignItems: 'center',
  },
  shareCopyAllText: { fontSize: rpx(26), color: '#1890ff', fontWeight: '500' },
  shareResultActions: { flexDirection: 'row', gap: rpx(16), width: '100%' },
  shareResultBtnSecondary: { flex: 1, paddingVertical: rpx(14), borderRadius: rpx(10), backgroundColor: Theme.bgPage, alignItems: 'center' },
  shareResultBtnSecondaryText: { fontSize: rpx(28), color: Theme.textSecondary },
  shareResultBtnPrimary: { flex: 1, paddingVertical: rpx(14), borderRadius: rpx(10), backgroundColor: Theme.primary, alignItems: 'center' },
  shareResultBtnPrimaryText: { fontSize: rpx(28), fontWeight: '600', color: '#fff' },

  /* 上传弹窗 */
  uploadOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  uploadSheet: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: rpx(20),
    borderTopRightRadius: rpx(20),
    paddingTop: rpx(12),
    paddingBottom: rpx(20),
    paddingHorizontal: rpx(40),
  },
  uploadHandle: {
    width: rpx(80), height: rpx(6), borderRadius: 3,
    backgroundColor: Theme.textPlaceholder, alignSelf: 'center', marginBottom: rpx(16),
  },
  uploadActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  uploadActionItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  uploadActionIcon: {
    width: rpx(100), height: rpx(100), borderRadius: rpx(16),
    alignItems: 'center', justifyContent: 'center', marginBottom: rpx(16),
  },
  uploadActionIconFolder: { backgroundColor: '#e6f4ff' },
  uploadActionIconPhoto: { backgroundColor: '#e6fffb' },
  uploadActionIconFile: { backgroundColor: '#e6f4ff' },
  uploadActionPlus: {
    position: 'absolute', right: rpx(8), bottom: rpx(8),
    fontSize: rpx(28), color: Theme.primaryBlue, fontWeight: 'bold',
  },
  uploadActionLabel: { fontSize: rpx(26), color: Theme.textPrimary },
});
