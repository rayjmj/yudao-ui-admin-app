/**
 * 考勤每日汇总 & 统计接口
 * 对应后端 /attendance/daily 相关 API
 */
import { get } from '@/src/services/api';

// ─── 类型定义 ───────────────────────────────────────────────────

/** 每日考勤汇总项 */
export type AttendanceDailyItem = {
  id: number;
  userId: number;
  groupId: number;
  shiftId: number;
  attendanceDate: string; // "2026-02-06"
  checkInTime?: string;    // ISO datetime
  checkInStatus: number;   // 0=正常 1=迟到 3=缺卡 4=补卡
  checkOutTime?: string;
  checkOutStatus: number;  // 0=正常 2=早退 3=缺卡 4=补卡
  workHours: number;
  overtimeHours: number;
  outsideCount: number;
  result: number;          // 0=正常 1=异常 2=休息 3=请假 4=出差
  confirmed: boolean;
  // 关联
  userName?: string;
  deptName?: string;
};

/** 我的月度统计概要 */
export type MyStatSummary = {
  month: string;           // "2026-02"
  totalDays: number;       // 应出勤天数
  attendedDays: number;    // 实出勤天数
  normalDays: number;      // 正常天数
  lateTimes: number;       // 迟到次数
  earlyTimes: number;      // 早退次数
  absentTimes: number;     // 缺卡次数
  leaveDays: number;       // 请假天数
  tripDays: number;        // 出差天数
  overtimeHours: number;   // 加班时长
  dailyList: AttendanceDailyItem[];
};

/** 团队统计概要 */
export type TeamStatSummary = {
  date: string;             // "2026-02-06"
  totalMembers: number;     // 应到人数
  attendedMembers: number;  // 实到人数
  lateMembers: number;      // 迟到人数
  absentMembers: number;    // 未打卡人数
  members: TeamMemberStat[];
};

/** 团队成员当日状态 */
export type TeamMemberStat = {
  userId: number;
  userName: string;
  deptName: string;
  avatar?: string;
  checkInTime?: string;
  checkInStatus: number;
  checkOutTime?: string;
  checkOutStatus: number;
  result: number;
};

export type PageResult<T> = { list: T[]; total: number };

/** 计算某月应出勤天数（排除周六日） */
function getWorkdaysInMonth(year: number, month: number): number {
  let count = 0;
  const d = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  while (d <= end) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count += 1;
    d.setDate(d.getDate() + 1);
  }
  return count;
}

/** 后端可能返回 "2026-02-20" 或 [2026, 2, 20]，统一为 yyyy-MM-dd */
function normalizeAttendanceDate(v: unknown): string {
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.length >= 3) {
    const [y, m, d] = v;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
}

/** 将后端返回的日汇总列表聚合成 MyStatSummary（后端 /my-stat 直接返回 List，需在客户端组包） */
function buildMyStatSummary(month: string, list: AttendanceDailyItem[]): MyStatSummary {
  const [y, m] = month.split('-').map(Number);
  const totalDays = getWorkdaysInMonth(y, m);
  const attendedDays = list.length ? new Set(list.map((x) => x.attendanceDate)).size : 0;
  let normalDays = 0;
  let lateTimes = 0;
  let earlyTimes = 0;
  let absentTimes = 0;
  let leaveDays = 0;
  let tripDays = 0;
  let overtimeHours = 0;
  for (const item of list) {
    if (item.result === 0) normalDays += 1;
    if (item.checkInStatus === 1) lateTimes += 1;
    if (item.checkOutStatus === 2) earlyTimes += 1;
    if (item.checkInStatus === 3 || item.checkOutStatus === 3) absentTimes += 1;
    if (item.result === 3) leaveDays += 1;
    if (item.result === 4) tripDays += 1;
    overtimeHours += Number(item.overtimeHours) || 0;
  }
  return {
    month,
    totalDays,
    attendedDays,
    normalDays,
    lateTimes,
    earlyTimes,
    absentTimes,
    leaveDays,
    tripDays,
    overtimeHours,
    dailyList: list,
  };
}

// ─── API 方法 ───────────────────────────────────────────────────

/** 我的考勤统计（按月）。后端返回日汇总数组，在此规范为 MyStatSummary 供统计页使用 */
export async function getMyAttendanceStat(params: {
  month: string; // "2026-02"
}): Promise<MyStatSummary> {
  const raw = await get<MyStatSummary | AttendanceDailyItem[] | Record<string, unknown>[]>('/attendance/daily/my-stat', {
    month: params.month,
  });
  const rawList = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && 'dailyList' in raw ? (raw as MyStatSummary).dailyList ?? [] : []);
  const list: AttendanceDailyItem[] = (rawList as AttendanceDailyItem[]).map((item) => ({
    ...item,
    attendanceDate: normalizeAttendanceDate(item.attendanceDate) || item.attendanceDate,
  }));
  return buildMyStatSummary(params.month, list);
}

/** 团队考勤统计（管理者） */
export function getTeamAttendanceStat(params: {
  date?: string;    // "2026-02-06"，默认今天
  deptId?: number;
}): Promise<TeamStatSummary> {
  const q: Record<string, string | number | undefined> = {};
  if (params.date) q.date = params.date;
  if (params.deptId) q.deptId = params.deptId;
  return get<TeamStatSummary>('/attendance/daily/team-stat', q);
}

/** 每日考勤汇总分页（管理端） */
export function getAttendanceDailyPage(params: {
  pageNo?: number;
  pageSize?: number;
  userId?: number;
  deptId?: number;
  attendanceDateStart?: string;
  attendanceDateEnd?: string;
  result?: number;
}): Promise<PageResult<AttendanceDailyItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 20,
  };
  if (params.userId) q.userId = params.userId;
  if (params.deptId) q.deptId = params.deptId;
  if (params.attendanceDateStart) q.attendanceDateStart = params.attendanceDateStart;
  if (params.attendanceDateEnd) q.attendanceDateEnd = params.attendanceDateEnd;
  if (params.result !== undefined) q.result = params.result;
  return get<PageResult<AttendanceDailyItem>>('/attendance/daily/page', q);
}
