/**
 * IM 私聊 1v1 音视频通话 API
 * 与后端 POST /system/im/call/start、accept、reject、end 对接
 */
import { post, get } from '../api';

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
 * @param reason 可选，'busy' 时主叫看到「对方忙线中」，'declined' 或默认时看到「对方已拒绝」
 */
export async function rejectCall(callId: number, reason?: 'busy' | 'declined'): Promise<void> {
  await post('/system/im/call/reject', { callId, reason });
}

/**
 * 挂断通话（主叫/被叫均可调用）
 */
export async function endCall(callId: number): Promise<void> {
  await post('/system/im/call/end', { callId });
}

/** 待接来电（WebSocket 断开时轮询降级） */
export interface PendingCallVO {
  callId: number;
  roomName: string;
  mode: 'audio' | 'video';
  callerName: string;
  callerId: number;
  conversationId: string;
}

/**
 * 轮询获取当前用户的待接来电列表
 * 后端接口：GET /system/im/call/pending
 * 若后端未实现此接口，返回空数组（静默降级）
 */
export async function fetchPendingCalls(): Promise<PendingCallVO[]> {
  try {
    const data = await get<PendingCallVO[]>('/system/im/call/pending');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
