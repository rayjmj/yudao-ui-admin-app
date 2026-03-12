/**
 * 会议室预约接口（与后端 /meeting/booking 对齐）
 */
import { get, post, put } from '@/src/services/api';

export type MeetingBookingVO = {
  id: number;
  roomId: number;
  roomName?: string;
  title: string;
  bookerId: number;
  bookerName?: string;
  startTime: string;
  endTime: string;
  repeatType?: number; // 0=不重复 1=每天 2=每周 3=每月
  repeatEndDate?: string;
  status: number; // 0=已取消 1=已预约 2=已签到 3=已结束
  remark?: string;
  meetingId?: number; // 关联的线上会议ID，同步创建时有值
  createTime?: string;
};

export type PageResult<T> = { list: T[]; total: number };

export function getMyBookingPage(params: {
  pageNo?: number;
  pageSize?: number;
  status?: number;
  roomId?: number;
  startTime?: string;
  endTime?: string;
}): Promise<PageResult<MeetingBookingVO>> {
  const q: Record<string, string | number | undefined> = {
    pageNo: params.pageNo ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.status != null) q.status = params.status;
  if (params.roomId != null) q.roomId = params.roomId;
  if (params.startTime) q.startTime = params.startTime;
  if (params.endTime) q.endTime = params.endTime;
  return get<PageResult<MeetingBookingVO>>('/meeting-booking/my-page', q);
}

export function createBooking(data: {
  roomId: number;
  title: string;
  startTime: string;
  endTime: string;
  repeatType?: number;
  repeatEndDate?: string;
  remark?: string;
  syncCreateOnline?: boolean; // 同步创建线上会议
}): Promise<number> {
  return post<number>('/meeting-booking/create', data);
}

export function cancelBooking(id: number): Promise<boolean> {
  return put<boolean>(`/meeting-booking/cancel?id=${id}`);
}

/** 签到：仅限本人在会议时间内操作 */
export function signInBooking(id: number): Promise<boolean> {
  return put<boolean>(`/meeting-booking/sign-in?id=${id}`);
}

/** 按会议室+日期查询预订列表（展示当前会议室预订状态与开始/结束时间） */
export type MeetingBookingByRoomVO = {
  id: number;
  bookerId?: number;
  title: string;
  bookerName?: string;
  startTime: string;
  endTime: string;
  status: number;
  meetingId?: number; // 关联的线上会议ID
};

export function listByRoom(params: {
  roomId: number;
  date?: string; // yyyy-MM-dd，不传默认当天
}): Promise<MeetingBookingByRoomVO[]> {
  const q: Record<string, string | number> = { roomId: params.roomId };
  if (params.date) q.date = params.date;
  return get<MeetingBookingByRoomVO[]>('/meeting-booking/list-by-room', q);
}

/** 可选时段：返回该日已占用时段 [{startTime,endTime}]，用于禁用时间或计算可选时段 */
export type OccupiedSlotVO = { startTime: string; endTime: string };

export function getAvailableSlots(params: {
  roomId: number;
  date?: string;
}): Promise<OccupiedSlotVO[]> {
  const q: Record<string, string | number> = { roomId: params.roomId };
  if (params.date) q.date = params.date;
  return get<OccupiedSlotVO[]>('/meeting-booking/available-slots', q);
}
