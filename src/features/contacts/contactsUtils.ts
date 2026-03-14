/**
 * 通讯录工具函数
 */
import { pinyin } from 'pinyin-pro';
import { getSimplePostList } from '@/src/services/post';
import type { SystemUserVO } from '@/src/services/systemUser';

export interface LetterSection {
  letter: string;
  data: SystemUserVO[];
}

/** 取姓名首字母：英文取首字，数字为 #，中文取拼音首字母（含零声母如 阿→A、欧→O） */
export function getInitial(name: string): string {
  const s = (name || '').trim()[0];
  if (!s) return '#';
  const code = s.charCodeAt(0);
  if (code >= 65 && code <= 90) return s;
  if (code >= 97 && code <= 122) return s.toUpperCase();
  if (code >= 48 && code <= 57) return '#';
  try {
    const initial = pinyin(s, { pattern: 'initial' });
    let first = (initial || '').trim()[0];
    if (first) {
      const upper = first.toUpperCase();
      if (upper >= 'A' && upper <= 'Z') return upper;
    }
    const full = pinyin(s, { toneType: 'none' });
    first = (full || '').trim()[0];
    if (first) {
      const upper = first.toUpperCase();
      if (upper >= 'A' && upper <= 'Z') return upper;
    }
  } catch {
    // ignore
  }
  return '#';
}

/** 格式化日期 YYYY-MM-DD */
export function formatContactDate(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  } catch {
    return dateStr;
  }
}

/** 工号：用 id 补零至 6 位 */
export function getEmployeeNo(uid?: number): string {
  if (!uid) return '—';
  return String(uid).padStart(6, '0');
}

/** 复制文本到剪贴板，失败时用 Alert 展示 */
export async function copyToClipboard(text: string, fallbackAlert: (msg: string) => void): Promise<void> {
  try {
    const { setStringAsync } = await import('@/src/platform/clipboard');
    await setStringAsync(text);
  } catch {
    fallbackAlert(text);
  }
}

/** 岗位 id → 名称，支持 number/string 两种 key（后端可能返回数字或字符串） */
export async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}
