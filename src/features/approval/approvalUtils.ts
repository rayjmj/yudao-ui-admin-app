/**
 * 审批页面工具函数
 */
import type { TaskDoneItem, TaskTodoItem } from '@/src/services/bpm/task';
import type { ApprovalSubTab } from './approvalConstants';

function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/** 筛选栏日期范围紧凑显示：月/日-月/日 */
export function formatDateRangeShort(range: [string, string]): string {
  const fmt = (s: string) => {
    const part = String(s).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
    const [, m, d] = part.split('-');
    return `${Number(m)}/${Number(d)}`;
  };
  return `${fmt(range[0])}-${fmt(range[1])}`;
}

export function formatTime(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate())
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/** 卡片右上角时间：MM-DD HH:mm */
export function formatTimeShort(s?: string | number): string {
  if (s === undefined || s === null) return '—';
  let d: Date;
  if (typeof s === 'number') {
    d = s > 1e12 ? new Date(s) : new Date(s * 1000);
  } else {
    const str = String(s).trim();
    if (!str) return '—';
    const normalized = str.replace(/\//g, '-');
    d = new Date(normalized);
    if (Number.isNaN(d.getTime())) {
      const num = Number(str);
      if (!Number.isNaN(num)) d = num > 1e12 ? new Date(num) : new Date(num * 1000);
    }
  }
  if (Number.isNaN(d.getTime())) {
    const raw = String(s);
    if (raw.length >= 16) return raw.slice(0, 16).replace(/\//g, '-');
    return raw || '—';
  }
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/** 已办任务审批结果 */
export function getTaskDoneResult(item: TaskDoneItem): 'approve' | 'reject' | null {
  if (item.result === 1 || item.status === 2) return 'approve';
  if (item.result === 2 || item.status === 3) return 'reject';
  return null;
}

/** 我审批的：状态 i18n key */
export function getTaskStatusLabel(subTab: ApprovalSubTab, item?: TaskTodoItem | TaskDoneItem): string {
  if (subTab === 'pending') return 'pending';
  if (subTab === 'done' && item) {
    const done = getTaskDoneResult(item as TaskDoneItem);
    return done === 'approve' ? 'approved' : done === 'reject' ? 'rejectedShort' : 'unknown';
  }
  if (subTab === 'cc') return 'cc';
  return 'pending';
}

/** 已提交：流程实例状态 i18n key */
export function getInstanceStatusLabelKey(status: number): string {
  if (status === 1) return 'pending';
  if (status === 2) return 'done';
  if (status === 3) return 'rejectedShort';
  if (status === 4) return 'cancelled';
  return 'pending';
}
