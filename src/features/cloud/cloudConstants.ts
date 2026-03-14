/**
 * 云盘页面常量
 */
import { SPACE_TYPE } from '@/src/services/cloud/constants';

export type TopTab = 'files' | 'shares' | 'transfer' | 'recycle';

export const TOP_TAB_KEYS: { key: TopTab; labelKey: string }[] = [
  { key: 'files', labelKey: 'cloud.tabFiles' },
  { key: 'transfer', labelKey: 'cloud.tabTransfer' },
  { key: 'shares', labelKey: 'cloud.tabShares' },
  { key: 'recycle', labelKey: 'cloud.tabRecycle' },
];

export const SPACE_TAB_KEYS = [
  { key: SPACE_TYPE.PERSONAL, labelKey: 'cloud.spacePersonal' },
  { key: SPACE_TYPE.DEPARTMENT, labelKey: 'cloud.spaceDepartment' },
  { key: SPACE_TYPE.ENTERPRISE, labelKey: 'cloud.spaceEnterprise' },
];

export const SHARE_STATUS_KEYS: Record<number, string> = {
  1: 'cloud.shareStatusNormal',
  2: 'cloud.shareStatusExpired',
  3: 'cloud.shareStatusCancelled',
};
export const SHARE_STATUS_COLORS: Record<number, string> = {
  1: '#52c41a',
  2: '#faad14',
  3: '#ff4d4f',
};
export const RESOURCE_TYPE_KEYS: Record<number, string> = {
  1: 'cloud.resourceFile',
  2: 'cloud.resourceFolder',
};

export const EXT_ICON_MAP: Record<string, { icon: string; color: string }> = {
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

export const DEFAULT_FILE_ICON = { icon: 'file-o' as const, color: '#8c8c8c' };

export const TRANSFER_SUB_TAB_KEYS: { key: 'download' | 'upload'; labelKey: string }[] = [
  { key: 'download', labelKey: 'cloud.subTabDownload' },
  { key: 'upload', labelKey: 'cloud.subTabUpload' },
];

/** 下载任务 */
export type TransferTask = {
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
export type UploadTask = {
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
