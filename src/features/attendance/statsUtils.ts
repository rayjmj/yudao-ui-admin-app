/**
 * 考勤统计页工具函数
 */
import type { AttendanceDailyItem } from '@/src/services/attendance/daily';

export function formatMonth(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 取 ISO 时间的 HH:mm */
export function formatTimeHm(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const h = d.getHours();
    const m = d.getMinutes();
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

/** 根据上班、下班打卡时间计算工时（小时，保留一位小数） */
export function calcWorkHoursFromTimes(checkInTime?: string, checkOutTime?: string): number {
  if (!checkInTime || !checkOutTime) return 0;
  try {
    const start = new Date(checkInTime).getTime();
    const end = new Date(checkOutTime).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
    return Math.round((end - start) / (1000 * 60 * 60) * 10) / 10;
  } catch {
    return 0;
  }
}

export function getWeekRange(d: Date): { start: Date; end: Date } {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const start = new Date(d);
  start.setDate(d.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/** 某月日历格：第一行 日～六，之后每行 7 格，空位为 null，日期为 1-31 */
export function getMonthCalendarGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month - 1, 1);
  const firstWeekday = first.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const flat: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const rows: (number | null)[][] = [];
  for (let i = 0; i < flat.length; i += 7) {
    rows.push(flat.slice(i, i + 7));
  }
  return rows;
}

export function getDatesInRange(start: Date, end: Date): string[] {
  const out: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    out.push(formatDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/** 上班状态文案：0=正常 1=迟到 3=缺卡 4=补卡 */
export function checkInStatusText(status: number, hasTime: boolean, t: (k: string) => string): string {
  if (!hasTime || status === 3) return t('attendance.notChecked');
  if (status === 0) return t('attendance.checked');
  if (status === 1) return t('attendance.statusLate');
  if (status === 4) return t('attendance.statusCorrection');
  return t('attendance.checked');
}

/** 下班状态文案：0=正常 2=早退 3=缺卡 4=补卡 */
export function checkOutStatusText(status: number, hasTime: boolean, t: (k: string) => string): string {
  if (!hasTime || status === 3) return t('attendance.notChecked');
  if (status === 0) return t('attendance.checked');
  if (status === 2) return t('attendance.statusEarly');
  if (status === 4) return t('attendance.statusCorrection');
  return t('attendance.checked');
}

export type StatsAggregate = {
  normalDays: number;
  abnormalDays: number;
  lateTimes: number;
  earlyTimes: number;
  absentTimes: number;
  leaveDays: number;
  tripDays: number;
  overtimeMinutes: number;
  outsideCount: number;
};

export function aggregateFromDailyList(list: AttendanceDailyItem[]): StatsAggregate {
  let normalDays = 0;
  let lateTimes = 0;
  let earlyTimes = 0;
  let absentTimes = 0;
  let leaveDays = 0;
  let tripDays = 0;
  let overtimeMinutes = 0;
  let outsideCount = 0;
  const seen = new Set<string>();
  for (const item of list) {
    const key = item.attendanceDate;
    if (seen.has(key)) continue;
    seen.add(key);
    if (item.result === 0) normalDays += 1;
    if (item.checkInStatus === 1) lateTimes += 1;
    if (item.checkOutStatus === 2) earlyTimes += 1;
    if (item.checkInStatus === 3 || item.checkOutStatus === 3) absentTimes += 1;
    if (item.result === 3) leaveDays += 1;
    if (item.result === 4) tripDays += 1;
    overtimeMinutes += Math.round((item.overtimeHours || 0) * 60);
    outsideCount += item.outsideCount || 0;
  }
  const totalDays = list.length ? new Set(list.map((x) => x.attendanceDate)).size : 0;
  return {
    normalDays,
    abnormalDays: totalDays - normalDays,
    lateTimes,
    earlyTimes,
    absentTimes,
    leaveDays,
    tripDays,
    overtimeMinutes,
    outsideCount,
  };
}
