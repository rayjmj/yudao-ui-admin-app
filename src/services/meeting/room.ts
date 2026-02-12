/**
 * 会议室接口（与后端 /meeting/room 对齐）
 */
import { get } from '@/src/services/api';

export type MeetingRoomVO = {
  id: number;
  name: string;
  location?: string;
  capacity?: number;
  equipment?: string;
  needApproval?: boolean;
  status: number;
  sort?: number;
  remark?: string;
};

export type MeetingRoomPageResult = {
  list: MeetingRoomVO[];
  total: number;
};

/**
 * 获取会议室分页列表（与Web端一致）
 */
export function getMeetingRoomPage(params: { pageNo: number; pageSize: number }): Promise<MeetingRoomPageResult> {
  return get<MeetingRoomPageResult>('/meeting-room/page', params);
}

/**
 * 获取会议室简单列表（不分页）
 * @deprecated 如果后端没有此接口，使用 getMeetingRoomPage 替代
 */
export function getMeetingRoomSimpleList(): Promise<MeetingRoomVO[]> {
  return get<MeetingRoomVO[]>('/meeting-room/simple-list');
}
