/**
 * 打卡页面工具函数
 */
import type { AttendanceRecord } from '@/src/services/attendance/record';

export function getOutsideRoundLabels(outs: AttendanceRecord[]): number[] {
  const labels: number[] = [];
  let round = 0;
  for (const r of outs) {
    if (r.type === 3) round += 1;
    labels.push(round);
  }
  return labels;
}

export function timeHHMM(s?: string): string {
  if (!s) return '--:--';
  const d = new Date(s);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function nowHHMMSS(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}:${String(n.getSeconds()).padStart(2, '0')}`;
}

export function nowHHMM(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
}

export function isCoordString(s: string): boolean {
  return /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test((s || '').trim());
}

export function formatDate(
  getText: (key: string, opts?: Record<string, number | string>) => string
): string {
  const now = new Date();
  const weekDays = getText('attendance.weekDays').split(',');
  const weekDay = weekDays[now.getDay()] ?? '';
  return getText('attendance.dateFormat', {
    m: now.getMonth() + 1,
    d: now.getDate(),
    w: weekDay,
  });
}
