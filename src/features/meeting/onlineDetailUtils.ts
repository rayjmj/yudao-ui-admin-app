/**
 * 在线会议详情工具函数
 */
import type { MeetingResp } from '@/src/services/meeting/online';

export function isPlaceholderName(name: string | undefined): boolean {
  return !name || /^User\s+\d+$/i.test(name.trim());
}

export function formatDateTimeFull(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 会议是否已过期（当前时间超过结束时间），用于客户端按结束时间视为已结束 */
export function isMeetingExpired(meeting: MeetingResp | null): boolean {
  if (!meeting?.endTime) return false;
  const end = new Date(meeting.endTime);
  return !isNaN(end.getTime()) && Date.now() > end.getTime();
}

export function getMeetingDuration(meeting: MeetingResp | null): string {
  if (!meeting?.startTime || !meeting?.endTime) return '';
  const start = new Date(meeting.startTime);
  const end = new Date(meeting.endTime);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return '';
  const mins = Math.round((end.getTime() - start.getTime()) / 60000);
  if (mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}
