/**
 * 会议列表 API
 */
import { get } from '../api';
import type { MeetingResp } from './meetingTypes';
import { normalizeMeeting } from './meetingUtils';

export async function getMyMeetings(params?: {
  status?: string;
  from?: string;
  to?: string;
}): Promise<MeetingResp[]> {
  const res = await get<Record<string, unknown>[] | { list?: Record<string, unknown>[] }>('/system/meeting/my', params);
  const list = Array.isArray(res) ? res : (res?.list ?? []);
  return (Array.isArray(list) ? list : []).map((raw) => normalizeMeeting(raw ?? {}));
}

export async function getMeetingsByConversation(
  conversationId: number
): Promise<MeetingResp[]> {
  return get<MeetingResp[]>('/system/meeting/by-conversation', { conversationId });
}

/** 按 IM 会话 RID 获取会议 */
export async function getMeetingsByConversationRid(
  conversationRid: string
): Promise<MeetingResp[]> {
  const res = await get<Record<string, unknown>[] | { list?: Record<string, unknown>[] }>(
    '/system/meeting/by-conversation-rid',
    { conversationRid }
  );
  const list = Array.isArray(res) ? res : (res?.list ?? []);
  return (Array.isArray(list) ? list : []).map((raw) => normalizeMeeting(raw ?? {}));
}
