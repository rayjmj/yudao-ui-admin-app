/**
 * IM 私聊 1v1 音视频通话 API
 * 与后端 POST /system/im/call/start、accept、reject、end 对接
 */
import { post } from '../api';

export type ImCallMode = 'audio' | 'video';

/** 发起通话后返回（主叫拿 token 进房） */
export interface ImCallStartResp {
  callId: number;
  mode: string;
  roomName: string;
  token: string;
  serverUrl: string;
}

/** 接听通话后返回（被叫拿 token 进房） */
export interface ImCallAcceptResp {
  callId: number;
  mode: string;
  roomName: string;
  token: string;
  serverUrl: string;
}

/**
 * 发起 1v1 通话（语音或视频）
 * @param conversationId IM 会话 ID（如 Rocket.Chat rid）
 * @param targetUserId 被叫用户 ID
 * @param mode 'audio' | 'video'
 */
export async function startCall(
  conversationId: string,
  targetUserId: number,
  mode: ImCallMode
): Promise<ImCallStartResp> {
  const data = await post<ImCallStartResp>('/system/im/call/start', {
    conversationId,
    targetUserId,
    mode: mode || 'audio',
  });
  return data as ImCallStartResp;
}

/**
 * 接听通话
 */
export async function acceptCall(callId: number): Promise<ImCallAcceptResp> {
  const data = await post<ImCallAcceptResp>('/system/im/call/accept', { callId });
  return data as ImCallAcceptResp;
}

/**
 * 拒绝通话
 */
export async function rejectCall(callId: number): Promise<void> {
  await post('/system/im/call/reject', { callId });
}

/**
 * 挂断通话（主叫/被叫均可调用）
 */
export async function endCall(callId: number): Promise<void> {
  await post('/system/im/call/end', { callId });
}
