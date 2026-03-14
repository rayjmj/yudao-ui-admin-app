/**
 * 会议创建 API
 */
import { post } from '../api';
import type { CreateMeetingReq } from './meetingTypes';

export async function createMeeting(req: CreateMeetingReq): Promise<number> {
  return post<number>('/system/meeting/create', req);
}
