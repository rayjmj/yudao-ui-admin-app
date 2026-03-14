/**
 * 群组通话 / 会议加入 API
 */
import { post } from '../api';
import type { GroupCallStartResp } from './meetingTypes';

export async function startGroupCall(
  conversationId: string,
  mode: 'audio' | 'video'
): Promise<GroupCallStartResp> {
  return post<GroupCallStartResp>('/system/im/group-call/start', {
    conversationId,
    mode,
  });
}

export async function joinGroupCall(callId: number): Promise<GroupCallStartResp> {
  return post<GroupCallStartResp>('/system/im/group-call/join', { callId });
}

export async function leaveGroupCall(callId: number): Promise<void> {
  await post('/system/im/group-call/leave', { callId });
}
