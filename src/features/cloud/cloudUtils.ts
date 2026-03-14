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
const VIDEO_EXTS = new Set(['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm']);

export function isMediaFile(fileName: string): boolean {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return false;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext);
}

export function getExtFromName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toUpperCase();
}
