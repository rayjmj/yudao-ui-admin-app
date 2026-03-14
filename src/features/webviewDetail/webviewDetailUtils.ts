import { PAGE_HTML_HEAD, PAGE_HTML_TAIL } from './webviewDetailConstants';

/** 后端 createTime 常为 UTC 或带时区的 ISO，需转为本地时间显示 */
export function formatWebviewDate(s?: string | number): string {
  if (s == null || s === '') return '';
  let date: Date;
  if (typeof s === 'number') {
    date = new Date(s);
  } else {
    const str = String(s).trim();
    if (!str) return '';
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str) && !/Z$|[+-]\d{2}:?\d{2}$/.test(str)) {
      date = new Date(str.replace(' ', 'T') + 'Z');
    } else {
      date = new Date(str);
    }
  }
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const hh = date.getHours();
  const mm = date.getMinutes();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d) + ' ' + (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildFullPageHtml(title: string, dateStr: string, content: string, emptyHint: string): string {
  const bodyContent = (content && content.trim()) ? content : '<p class="empty-hint">' + escapeHtml(emptyHint) + '</p>';
  return (
    PAGE_HTML_HEAD +
    '<div class="title">' + escapeHtml(title) + '</div>' +
    '<div class="meta">' + escapeHtml(dateStr) + '</div>' +
    '<div class="body">' + bodyContent + '</div>' +
    PAGE_HTML_TAIL
  );
}

export function normalizeId(raw: string | string[] | undefined): string | undefined {
  if (raw == null) return undefined;
  return typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
}
