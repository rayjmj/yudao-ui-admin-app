/**
 * 考勤打卡记录接口（App 端核心）
 * 对应后端 /attendance/record 相关 API
 */
import { get, post } from '@/src/services/api';

// ─── 类型定义 ───────────────────────────────────────────────────

/** 打卡地点信息 */
export type AttendanceLocation = {
  id: number;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number; // 允许打卡半径（米）
};

/** 班次信息 */
export type AttendanceShift = {
  id: number;
  name: string;
  checkInTime: string;  // "09:00"
  checkOutTime: string; // "18:00"
  checkInStart: string;
  checkInEnd: string;
  checkOutStart: string;
  checkOutEnd: string;
  lateMinutes: number;
  earlyMinutes: number;
  flexibleMinutes: number;
  workHours: number;
};

/** 考勤组信息 */
export type AttendanceGroup = {
  id: number;
  name: string;
  type: number; // 1=固定班制 2=弹性班制 3=自由打卡
};

/** 打卡记录 */
export type AttendanceRecord = {
  id: number;
  type: number;       // 1=上班 2=下班 3=外出 4=外出返回
  checkTime: string;  // ISO datetime
  status: number;     // 0=正常 1=迟到 2=早退 3=缺卡 4=补卡 5=外勤
  locationResult: number; // 0=范围内 1=范围外 2=无法定位
  address?: string;
  remark?: string;
  source?: number;    // 0=手动打卡 1=考勤机 2=补卡 3=系统自动
};

/** GET /attendance/record/today 响应 */
export type TodayAttendanceVO = {
  group: AttendanceGroup;
  shift: AttendanceShift | null;
  locations: AttendanceLocation[];
  records: AttendanceRecord[];
  nextAction: 'check_in' | 'check_out' | 'done';
  requirePhoto: boolean;
  detectMockLocation: boolean;
};

/** POST /attendance/record/check-in 请求体 */
export type CheckInParams = {
  type: number;       // 1=上班 2=下班 3=外出 4=外出返回
  latitude: number;
  longitude: number;
  address: string;
  wifiName?: string;
  wifiMac?: string;
  deviceId?: string;
  photoUrl?: string;
  remark?: string;    // 外出打卡必填
  mockLocation?: boolean; // 是否虚拟定位
};

/** POST /attendance/record/check-in 响应 */
export type CheckInResultVO = {
  id: number;
  type: number;
  checkTime: string;
  status: number;
  locationResult: number;
  message: string;
};

/** 打卡记录列表项（我的记录/管理端记录） */
export type AttendanceRecordItem = {
  id: number;
  userId: number;
  groupId: number;
  shiftId: number;
  attendanceDate: string;
  type: number;
  checkTime: string;
  status: number;
  latitude: number;
  longitude: number;
  address: string;
  locationResult: number;
  wifiName?: string;
  photoUrl?: string;
  remark?: string;
  source: number;
  // 关联信息
  userName?: string;
  deptName?: string;
};

export type PageResult<T> = { list: T[]; total: number };

// ─── API 方法 ───────────────────────────────────────────────────

/** 获取今日打卡状态 */
export function getAttendanceToday(): Promise<TodayAttendanceVO> {
  return get<TodayAttendanceVO>('/attendance/record/today');
}

/** 打卡（上班/下班/外出） */
export function checkIn(data: CheckInParams): Promise<CheckInResultVO> {
  return post<CheckInResultVO>('/attendance/record/check-in', data);
}

/** 我的打卡记录分页 */
export function getMyRecordPage(params: {
  pageNo?: number;
  pageSize?: number;
  attendanceDateStart?: string;
  attendanceDateEnd?: string;
}): Promise<PageResult<AttendanceRecordItem>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 20,
  };
  if (params.attendanceDateStart) q.attendanceDateStart = params.attendanceDateStart;
  if (params.attendanceDateEnd) q.attendanceDateEnd = params.attendanceDateEnd;
  return get<PageResult<AttendanceRecordItem>>('/attendance/record/my-page', q);
}
