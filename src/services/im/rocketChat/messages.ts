/**
 * Rocket.Chat 消息：历史、发送、删除、编辑、已读回执
 */
import { get, post } from '@/src/services/api';
import { rcProxy } from './proxy';
import type { RcMessage, ReadReceiptItem } from './types';

import i18n from 'i18next';

interface HistoryRes {
  success?: boolean;
  messages?: RcMessage[];
}

interface SendMessageRes {
  success?: boolean;
  message?: RcMessage;
}

const RETRY_DELAYS_MS = [800, 1600, 3200];

async function withRetry<T>(
  fn: () => Promise<T | null>,
  check: (r: T | null) => boolean
): Promise<T | null> {
  for (let i = 0; i <= RETRY_DELAYS_MS.length; i++) {
    const r = await fn();
    if (check(r)) return r;
    if (i < RETRY_DELAYS_MS.length) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[i]));
    }
  }
  return null;
}

function getHistoryPath(roomType: string): string {
  if (roomType === 'd') return '/im.history';
  if (roomType === 'p') return '/groups.history';
  return '/channels.history';
}

async function fetchRoomHistory(
  path: string,
  params: Record<string, string | number>
): Promise<RcMessage[] | null> {
  const res = await withRetry(
    () => rcProxy<HistoryRes>(path, { method: 'GET', params }),
    (r) => !!(r?.messages && Array.isArray(r.messages))
  );
  if (res?.messages && Array.isArray(res.messages)) return res.messages;
  return null;
}

export async function getRoomHistory(
  roomId: string,
  roomType: string,
  count = 50,
  latest?: string,
  oldest?: string
): Promise<RcMessage[]> {
  const path = getHistoryPath(roomType);
  const params: Record<string, string | number> = { roomId, count };
  if (latest) params.latest = latest;
  if (oldest) params.oldest = oldest;
  const messages = await fetchRoomHistory(path, params);
  return messages ?? [];
}

export async function getRoomLastMessage(roomId: string, roomType: string): Promise<RcMessage | null> {
  const messages = await getRoomHistory(roomId, roomType, 1);
  return messages[0] ?? null;
}

export async function sendMessage(roomId: string, text: string): Promise<RcMessage | null> {
  const doSend = () =>
    rcProxy<SendMessageRes>('/chat.sendMessage', {
      method: 'POST',
      body: { message: { rid: roomId, msg: text } },
    });
  let res = await doSend();
  if (!res?.message) res = await doSend();
  const msg = res?.message ?? null;
  if (msg) notifyMessageSent(roomId, text, msg.ts).catch(() => {});
  return msg;
}

const previewMap: Record<string, string> = {
  group_call_started: '[群通话]',
  group_call_ended: '[群通话结束]',
  call_started: '[语音通话]',
  call_ended: '[通话结束]',
  call_missed: '[未接来电]',
  meeting_invite: '[会议邀请]',
  approval_share: '[审批]',
  cloud_file_share: '[云盘文件]',
};

function getLocalizedPreview(type: string): string {
  const keyMap: Record<string, string> = {
    group_call_started: 'im.groupCallInProgress',
    group_call_ended: 'im.groupCallEnded',
    call_started: 'im.voiceCallMsg',
    call_ended: 'im.callEnded',
    call_missed: 'im.callMissed',
    meeting_invite: 'im.meetingInviteTitle',
    approval_share: 'im.approvalShare',
    cloud_file_share: 'im.cloudFileShare',
  };
  const key = keyMap[type];
  return key ? i18n.t(key) : previewMap[type] || '';
}

export async function sendCustomMessage(
  roomId: string,
  type: string,
  text: string,
  extra?: Record<string, unknown>,
): Promise<RcMessage | null> {
  const videoCallLabel = i18n.t('im.videoCallMsg', { defaultValue: '[视频通话]' });
  const preview = text || getLocalizedPreview(type) || (extra?.mode === 'video' ? videoCallLabel : getLocalizedPreview(type)) || `[${type}]`;
  const doSend = () =>
    rcProxy<SendMessageRes>('/chat.sendMessage', {
      method: 'POST',
      body: { message: { rid: roomId, msg: preview, t: type, extra } },
    });
  let res = await doSend();
  if (!res?.message) res = await doSend();
  const msg = res?.message ?? null;
  if (msg) notifyMessageSent(roomId, preview, msg.ts).catch(() => {});
  return msg;
}

export async function notifyMessageSent(
  roomId: string,
  msg: string,
  ts?: string
): Promise<void> {
  try {
    const preview = msg.length > 200 ? msg.slice(0, 200) + '…' : msg;
    const pairs = [`roomId=${encodeURIComponent(roomId)}`, `msg=${encodeURIComponent(preview)}`];
    if (ts) pairs.push(`ts=${encodeURIComponent(ts)}`);
    await post<void>('/system/rocket-chat/notify-message-sent?' + pairs.join('&'), undefined);
  } catch {
    // 静默忽略
  }
}

export async function deleteMessage(msgId: string, roomId: string): Promise<boolean> {
  const qs = `msgId=${encodeURIComponent(msgId)}&roomId=${encodeURIComponent(roomId)}`;
  // 后端接口遵循统一包装：成功时 code=0/200，失败时抛出错误，
  // data 可能为 true / null / 未返回，这里不再依赖具体返回值，只要不抛错即认为成功
  await post<unknown>(`/system/rocket-chat/message-delete?${qs}`, undefined);
  return true;
}

export async function getMessageReadReceipts(messageId: string): Promise<ReadReceiptItem[]> {
  try {
    const res = await get<{ receipts?: ReadReceiptItem[] }>(
      '/system/rocket-chat/message-read-receipts',
      { messageId }
    );
    return Array.isArray(res?.receipts) ? res.receipts : [];
  } catch {
    return [];
  }
}

export async function updateMessage(msgId: string, roomId: string, text: string): Promise<RcMessage | null> {
  try {
    const qs = `msgId=${encodeURIComponent(msgId)}&roomId=${encodeURIComponent(roomId)}&text=${encodeURIComponent(text)}`;
    const res = await post<RcMessage | Record<string, unknown>>(`/system/rocket-chat/message-update?${qs}`, undefined);
    if (res && typeof res === 'object' && '_id' in res) return res as RcMessage;
    return null;
  } catch {
    return null;
  }
}

