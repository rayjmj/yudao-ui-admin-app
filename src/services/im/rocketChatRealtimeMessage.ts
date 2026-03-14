/**
 * Rocket.Chat 实时消息解析与来电检测
 */
import type { RcMessage } from './rocketChat';

export interface IncomingCallPayload {
  callId: number;
  roomName: string;
  mode: 'audio' | 'video';
  callerName: string;
  callerId: number;
  conversationId: string;
  isGroupCall?: boolean;
}

export type IncomingCallHandler = (payload: IncomingCallPayload) => void;

export function parseRcMessage(payload: Record<string, unknown>, roomId?: string): RcMessage | null {
  const m = payload;
  const rid = roomId ?? (m.rid ?? m.roomId) as string | undefined;
  if (!rid && !m._id) return null;
  return {
    _id: String(m._id ?? m.id ?? ''),
    msg: String(m.msg ?? m.message ?? ''),
    ts: String(m.ts ?? ''),
    t: m.t as string | undefined,
    u: m.u as RcMessage['u'],
    extra: m.extra as Record<string, unknown> | undefined,
  };
}

export function checkIncomingCall(
  payload: Record<string, unknown>,
  conversationId: string,
  handlers: Set<IncomingCallHandler>
): void {
  const t = payload.t as string | undefined;
  const isGroupCall = t === 'group_call_started';
  if (t !== 'call_started' && !isGroupCall) return;
  const extra = (payload.extra ?? payload.callData) as Record<string, unknown> | undefined;
  if (!extra) return;
  const u = payload.u as Record<string, unknown> | undefined;
  const callPayload: IncomingCallPayload = {
    callId: Number(extra.callId ?? 0),
    roomName: String(extra.roomName ?? ''),
    mode: (extra.mode === 'video' ? 'video' : 'audio'),
    callerName: String(extra.callerName ?? (u?.username ?? '') ?? ''),
    callerId: Number(extra.callerId ?? 0),
    conversationId,
    isGroupCall,
  };
  if (callPayload.callId > 0) {
    handlers.forEach((h) => h(callPayload));
  }
}
