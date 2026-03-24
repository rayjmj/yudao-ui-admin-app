/**
 * 云盘页面工具函数
 */
import { EXT_ICON_MAP, DEFAULT_FILE_ICON } from './cloudConstants';

export function fmtDate(s: string | number): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

export function getFileIcon(fileName: string): { icon: string; color: string } {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return DEFAULT_FILE_ICON;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return EXT_ICON_MAP[ext] || DEFAULT_FILE_ICON;
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'heic', 'heif', 'svg']);
const PREVIEWABLE_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'heic', 'heif']);
const VIDEO_EXTS = new Set(['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm']);

/** kkFileView 支持在线预览的所有格式 */
const KKFILEVIEW_EXTS = new Set([
  // Office 文档
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  // PDF
  'pdf',
  // OpenDocument
  'odt', 'ods', 'odp',
  // 文本 & 代码
  'txt', 'md', 'log', 'json', 'xml', 'yaml', 'yml',
  'js', 'ts', 'java', 'py', 'c', 'cpp', 'h', 'cs', 'go', 'rb', 'php', 'sh', 'bat',
  'html', 'htm', 'css', 'less', 'scss', 'sql', 'properties', 'ini', 'cfg',
  // CSV
  'csv',
  // 图片（kkFileView 也支持，但我们用原生预览更好）
  // 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'ico', 'tif', 'tiff',
  // 压缩包
  'zip', 'rar', '7z', 'tar', 'gz', 'gzip', 'jar',
  // CAD
  'dwg', 'dxf',
  // 3D
  'stl', 'obj', 'fbx',
  // 音视频（kkFileView 支持）
  'mp3', 'wav', 'flac', 'aac', 'ogg', 'wma',
  'mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm', 'rm', 'rmvb',
  // 电子书
  'epub',
  // 国密文档
  'ofd',
  // 邮件
  'eml',
  // TIFF
  'tif', 'tiff',
  // DCM 医学影像
  'dcm',
]);

function getExt(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase();
}

export function isImageFile(fileName: string): boolean {
  return PREVIEWABLE_IMAGE_EXTS.has(getExt(fileName));
}

/** 判断是否可通过 kkFileView 在线预览（非图片类） */
export function isDocPreviewable(fileName: string): boolean {
  return KKFILEVIEW_EXTS.has(getExt(fileName));
}

/** 判断文件是否支持应用内预览（图片原生 + 文档 kkFileView） */
export function isPreviewable(fileName: string): boolean {
  return isImageFile(fileName) || isDocPreviewable(fileName);
}

/** 获取预览类型：image 用原生组件，doc 用 kkFileView WebView */
export function getPreviewType(fileName: string): 'image' | 'doc' | null {
  if (isImageFile(fileName)) return 'image';
  if (isDocPreviewable(fileName)) return 'doc';
  return null;
}

export function isMediaFile(fileName: string): boolean {
  const ext = getExt(fileName);
  return IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext);
}

export function getExtFromName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toUpperCase();
}
