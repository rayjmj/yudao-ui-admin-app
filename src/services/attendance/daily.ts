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

// ─── API 方法 ───────────────────────────────────────────────────

/** 我的考勤统计（按月） */
export function getMyAttendanceStat(params: {
  month: string; // "2026-02"
}): Promise<MyStatSummary> {
  return get<MyStatSummary>('/attendance/daily/my-stat', { month: params.month });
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
