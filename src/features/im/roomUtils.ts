/**
 * IM 聊天室工具函数
 */
import type { RcMessage } from '@/src/services/im/rocketChat';
import { RECALL_EDIT_MAX_AGE_MS, AVATAR_COLORS } from './roomConstants';

/** 解析消息 ts（兼容 ISO 字符串、毫秒数、MongoDB {$date} 对象） */
export function parseMessageTs(msg: RcMessage | null): number | null {
  if (!msg?.ts) return null;
  const raw = msg.ts as string | number | { $date?: string };
  let ms: number;
  if (typeof raw === 'number') {
    ms = raw;
  } else if (typeof raw === 'string') {
    ms = new Date(raw).getTime();
  } else if (raw && typeof raw === 'object' && typeof (raw as { $date?: string }).$date === 'string') {
    ms = new Date((raw as { $date: string }).$date).getTime();
  } else {
    return null;
  }
  return Number.isFinite(ms) ? ms : null;
}

export const canRecallOrEdit = (msg: RcMessage | null): boolean => {
  const ts = parseMessageTs(msg);
  if (ts == null) return false;
  const age = Date.now() - ts;
  return age >= 0 && age <= RECALL_EDIT_MAX_AGE_MS;
};

export function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

/** 微信风格时间分割，需传入 t 以支持多语言 */
export function formatTimeDivider(
  ts: string,
  t: (key: string, opts?: { [k: string]: number | string }) => string
): string {
  try {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yest = new Date(today.getTime() - 86400000);
    const msgD = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    if (msgD.getTime() === today.getTime()) return timeStr;
    if (msgD.getTime() === yest.getTime()) return `${t('im.yesterday')} ${timeStr}`;
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const year = d.getFullYear();
    if (d.getFullYear() === now.getFullYear()) return `${t('im.monthDay', { month, day })} ${timeStr}`;
    return `${t('im.yearMonthDay', { year, month, day })} ${timeStr}`;
  } catch {
    return '';
  }
}

/**
 * 间隔 > 5 分钟显示时间（inverted 列表：index 0 = 最新，index 越大越旧）
 * 时间线显示在当前消息上方 = inverted 中显示在当前消息下方
 * 比较当前消息和比它更旧的下一条消息（index + 1）
 */
export function needTimeDivider(msgs: RcMessage[], idx: number): boolean {
  if (idx === msgs.length - 1) return true;
  try {
    return new Date(msgs[idx].ts).getTime() - new Date(msgs[idx + 1].ts).getTime() > 300000;
  } catch {
    return false;
  }
}
