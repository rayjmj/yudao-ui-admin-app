/**
 * 在线会议 API 服务
 * 对接后端 /system/meeting/* 接口
 * 兼容后端 snake_case (start_time/end_time) 与 camelCase (startTime/endTime)
 */
import { Platform } from 'react-native';
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { get, post, put } from '../api';

/** 从原始响应中提取字段，兼容 snake_case 与 camelCase */
function pick<T extends Record<string, unknown>>(raw: T, camel: keyof T, snake: string): unknown {
  return raw[camel] ?? (raw as Record<string, unknown>)[snake];
}

/** 将后端时间转为 ISO 字符串，兼容数字时间戳、Date、字符串、数组 */
function toIsoTime(v: unknown): string {
  if (v == null || v === '') return '';
  if (typeof v === 'number') {
    const d = new Date(v > 1e10 ? v : v * 1000);
    return isNaN(d.getTime()) ? '' : d.toISOString();
  }
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? '' : v.toISOString();
  }
  // Jackson 可能返回 [year, month, day, hour, minute, second] 数组
  if (Array.isArray(v) && v.length >= 5) {
    const [y, mo, d, h = 0, mi = 0, s = 0] = v.map(Number);
    const date = new Date(y, mo - 1, d, h, mi, s);
    return isNaN(date.getTime()) ? '' : date.toISOString();
  }
  const s = String(v);
  if (!s) return '';
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

function normalizeParticipant(raw: Record<string, unknown>): MeetingParticipant {
  const userId = Number(raw.userId ?? raw.user_id ?? 0);
  const userName = raw.userName ?? raw.user_name;
  const avatar = raw.avatar;
  const role = raw.role;
  const inviteStatus = raw.inviteStatus ?? raw.invite_status;
  const joinStatus = raw.joinStatus ?? raw.join_status;
  const languagePref = raw.languagePref ?? raw.language_pref;
  return {
    id: raw.id != null ? Number(raw.id) : undefined,
    userId,
    userName: userName != null ? String(userName) : undefined,
    avatar: avatar != null ? String(avatar) : undefined,
    role: role != null ? String(role) : '',
    inviteStatus: inviteStatus != null ? String(inviteStatus) : undefined,
    joinStatus: joinStatus != null ? String(joinStatus) : undefined,
    languagePref: languagePref != null ? String(languagePref) : undefined,
  };
}

function normalizeMeeting(raw: Record<string, unknown>): MeetingResp {
  return {
    id: Number(pick(raw, 'id', 'id')) || 0,
    title: String(pick(raw, 'title', 'title') ?? ''),
    description: raw.description != null ? String(raw.description) : undefined,
    organizerId: Number(pick(raw, 'organizerId', 'organizer_id')) || 0,
    organizerName: raw.organizerName != null ? String(raw.organizerName) : (raw.organizer_name != null ? String(raw.organizer_name) : undefined),
    startTime: toIsoTime(pick(raw, 'startTime', 'start_time')),
    endTime: toIsoTime(pick(raw, 'endTime', 'end_time')),
    status: String(pick(raw, 'status', 'status') ?? ''),
    roomName: String(pick(raw, 'roomName', 'room_name') ?? ''),
    imConversationId: raw.imConversationId != null ? Number(raw.imConversationId) : (raw.im_conversation_id != null ? Number(raw.im_conversation_id) : undefined),
    isRecurring: (() => {
      const v = raw.isRecurring ?? raw.is_recurring;
      return v === true ? true : v === false ? false : undefined;
    })(),
    recurrenceRule: raw.recurrenceRule != null ? String(raw.recurrenceRule) : (raw.recurrence_rule != null ? String(raw.recurrence_rule) : undefined),
    extra: raw.extra != null ? String(raw.extra) : undefined,
    createTime: raw.createTime != null ? String(raw.createTime) : (raw.create_time != null ? String(raw.create_time) : undefined),
    participants: Array.isArray(raw.participants)
      ? (raw.participants as Record<string, unknown>[]).map(normalizeParticipant)
      : undefined,
  };
}

export interface MeetingParticipant {
  id?: number;
  userId: number;
  userName?: string;
  avatar?: string;
  role: string;
  inviteStatus?: string;
  joinStatus?: string;
  languagePref?: string;
}

export interface MeetingResp {
  id: number;
  title: string;
  description?: string;
  organizerId: number;
  organizerName?: string;
  startTime: string;
  endTime: string;
  status: string;
  roomName: string;
  imConversationId?: number;
  isRecurring?: boolean;
  recurrenceRule?: string;
  extra?: string;
  createTime?: string;
  participants?: MeetingParticipant[];
}

export interface MeetingTokenResp {
  meetingId: number;
  roomName: string;
  token: string;
  serverUrl: string;
}

export interface MeetingSummaryResp {
  id: number;
  meetingId: number;
  language: string;
  summary: string;
  decisions?: string;
  actionItems?: string;
  generatedBy?: string;
  generatedAt?: string;
}

export interface MeetingTranscriptionResp {
  id: number;
  meetingId: number;
  speakerId?: number;
  speakerName?: string;
  language?: string;
  startTime: string;
  endTime: string;
  textOriginal: string;
  textMainLang?: string;
  segmentIndex: number;
}

export interface CreateMeetingReq {
  title: string;
  description?: string;
  /** 开始时间：后端期望 epoch 毫秒数 */
  startTime: string | number;
  /** 结束时间：后端期望 epoch 毫秒数 */
  endTime: string | number;
  participants?: { userId: number; role?: string; languagePref?: string }[];
  imConversationId?: number;
  /** IM 会话 RID（Rocket.Chat room id 等字符串） */
  imConversationRid?: string;
  isRecurring?: boolean;
  recurrenceRule?: string;
  extra?: string;
}

export async function createMeeting(req: CreateMeetingReq): Promise<number> {
  return post<number>('/system/meeting/create', req);
}

export async function updateMeeting(data: {
  id: number;
  title?: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  extra?: string;
}): Promise<void> {
  await put('/system/meeting/update', data);
}

export async function cancelMeeting(id: number): Promise<void> {
  await post(`/system/meeting/cancel?id=${id}`);
}

/** 会议中邀请参与人（需后端实现 POST /system/meeting/invite） */
export async function inviteMeetingParticipants(
  meetingId: number,
  userIds: number[]
): Promise<void> {
  await post('/system/meeting/invite', { meetingId, userIds });
}

export async function getMeeting(id: number): Promise<MeetingResp> {
  const raw = await get<Record<string, unknown> | null>('/system/meeting/get', { id });
  return normalizeMeeting(raw && typeof raw === 'object' ? raw : {});
}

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

/** 按 IM 会话 RID 获取会议（Rocket.Chat room id 等字符串） */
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

export async function getMeetingToken(
  id: number,
  languagePref?: string
): Promise<MeetingTokenResp> {
  return post<MeetingTokenResp>(`/system/meeting/token?id=${id}`, {
    languagePref,
  });
}

export async function getTranscriptions(
  id: number,
  language?: string
): Promise<MeetingTranscriptionResp[]> {
  return get<MeetingTranscriptionResp[]>('/system/meeting/transcriptions', {
    id,
    language,
  });
}

export async function generateSummary(
  id: number,
  language?: string
): Promise<void> {
  await post(`/system/meeting/summary/generate?id=${id}`, undefined);
}

export async function getMeetingSummaries(
  id: number,
  language?: string
): Promise<MeetingSummaryResp[]> {
  return get<MeetingSummaryResp[]>('/system/meeting/summary', { id, language });
}

/** Group call APIs */
export interface GroupCallStartResp {
  callId: number;
  mode: string;
  roomName: string;
  token: string;
  serverUrl: string;
}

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

export async function leaveMeeting(id: number): Promise<void> {
  await post(`/system/meeting/leave?id=${id}`);
}

/** 主持人静音指定参会人（需后端实现 LiveKit mutePublishedTrack） */
export async function muteMeetingParticipant(
  meetingId: number,
  participantIdentity: string
): Promise<void> {
  await post('/system/meeting/mute-participant', {
    meetingId,
    participantIdentity,
  });
}

/** 主持人请出指定参会人（需后端实现 LiveKit removeParticipant） */
export async function removeMeetingParticipant(
  meetingId: number,
  participantIdentity: string
): Promise<void> {
  await post('/system/meeting/remove-participant', {
    meetingId,
    participantIdentity,
  });
}

/** 录制相关 */
export interface MeetingRecordingVO {
  id: number;
  meetingId: number;
  egressId: string;
  fileUrl?: string;
  status: string;
  createTime?: string;
}

export interface RecordingStatusResp {
  egressId?: string;
  running: boolean;
  fileUrl?: string;
}

export async function startRecording(meetingId: number): Promise<{ egressId: string }> {
  return post<{ egressId: string }>(`/system/meeting/recording/start?id=${meetingId}`, undefined);
}

export async function stopRecording(meetingId: number, egressId: string): Promise<void> {
  await post(`/system/meeting/recording/stop?id=${meetingId}`, { egressId });
}

export async function getRecordingStatus(meetingId: number): Promise<RecordingStatusResp> {
  return get<RecordingStatusResp>('/system/meeting/recording/status', { id: meetingId });
}

export async function getMeetingRecordings(meetingId: number): Promise<MeetingRecordingVO[]> {
  const res = await get<MeetingRecordingVO[] | { list?: MeetingRecordingVO[] }>(
    '/system/meeting/recordings',
    { id: meetingId }
  );
  const list = Array.isArray(res) ? res : (res as { list?: MeetingRecordingVO[] })?.list ?? [];
  return Array.isArray(list) ? list : [];
}

// ── Meeting Chat ──

export interface MeetingChatMessageResp {
  id: number;
  meetingId: number;
  senderId: number;
  senderName?: string;
  targetUserId?: number;
  content: string;
  msgType?: string;
  createTime: string;
  isPrivate?: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentSize?: number;
  attachmentMime?: string;
}

export interface MeetingChatUploadResult {
  url: string;
  name: string;
  size: number;
  mimeType: string;
}

export type MeetingChatUploadProgressCallback = (loaded: number, total: number) => void;

/**
 * 上传会议聊天附件到后端
 * @returns 附件信息，用于 sendMeetingChatMessage 的 attachment 参数
 */
export async function uploadMeetingChatFile(
  meetingId: number,
  fileUri: string,
  fileName: string,
  mimeType: string,
  onProgress?: MeetingChatUploadProgressCallback
): Promise<MeetingChatUploadResult | null> {
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: fileName,
    type: mimeType,
  } as unknown as Blob);
  formData.append('meetingId', String(meetingId));

  const url = `${config.API_BASE_URL}/system/meeting/chat/upload`;
  const headers: Record<string, string> = { 'X-Platform': Platform.OS };
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    if (onProgress) {
      xhr.upload.addEventListener('progress', (e) => {
        onProgress(e.loaded, e.lengthComputable ? e.total : 0);
      });
    }
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        resolve(null);
        return;
      }
      try {
        const json = JSON.parse(xhr.responseText) as { code?: number; data?: MeetingChatUploadResult };
        const data = json?.data;
        if (data?.url && data?.name != null) {
          resolve({
            url: data.url,
            name: data.name,
            size: data.size ?? 0,
            mimeType: data.mimeType ?? mimeType,
          });
        } else {
          resolve(null);
        }
      } catch {
        resolve(null);
      }
    };
    xhr.onerror = () => resolve(null);
    xhr.send(formData as unknown as XMLHttpRequestBodyInit);
  });
}

export async function sendMeetingChatMessage(
  meetingId: number,
  content: string,
  options?: {
    msgType?: string;
    targetUserId?: number;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentSize?: number;
    attachmentMime?: string;
  }
): Promise<number> {
  const raw = await post<number | { id?: number }>('/system/meeting/chat/send', {
    meetingId,
    content,
    msgType: options?.msgType ?? 'TEXT',
    targetUserId: options?.targetUserId ?? undefined,
    attachmentUrl: options?.attachmentUrl ?? undefined,
    attachmentName: options?.attachmentName ?? undefined,
    attachmentSize: options?.attachmentSize ?? undefined,
    attachmentMime: options?.attachmentMime ?? undefined,
  });
  return typeof raw === 'number' ? raw : (raw?.id ?? 0);
}

export async function getMeetingChatMessages(
  meetingId: number,
  options?: { afterId?: number; limit?: number }
): Promise<MeetingChatMessageResp[]> {
  const params: Record<string, string | number> = { id: meetingId };
  if (options?.afterId != null) params.afterId = options.afterId;
  if (options?.limit != null) params.limit = options.limit;
  const list = await get<MeetingChatMessageResp[] | Record<string, unknown>[]>(
    '/system/meeting/chat/list',
    params
  );
  if (!Array.isArray(list)) return [];
  return list.map((raw) => {
    const r = raw as Record<string, unknown>;
    return {
      id: Number(r.id ?? 0),
      meetingId: Number(r.meetingId ?? r.meeting_id ?? 0),
      senderId: Number(r.senderId ?? r.sender_id ?? 0),
      senderName: r.senderName != null ? String(r.senderName) : (r.sender_name != null ? String(r.sender_name) : undefined),
      targetUserId: r.targetUserId != null ? Number(r.targetUserId) : (r.target_user_id != null ? Number(r.target_user_id) : undefined),
      content: String(r.content ?? ''),
      msgType: r.msgType != null ? String(r.msgType) : (r.msg_type != null ? String(r.msg_type) : undefined),
      createTime: r.createTime != null ? String(r.createTime) : (r.create_time != null ? String(r.create_time) : ''),
      isPrivate: r.isPrivate ?? r.is_private,
      attachmentUrl: r.attachmentUrl != null ? String(r.attachmentUrl) : (r.attachment_url != null ? String(r.attachment_url) : undefined),
      attachmentName: r.attachmentName != null ? String(r.attachmentName) : (r.attachment_name != null ? String(r.attachment_name) : undefined),
      attachmentSize: r.attachmentSize != null ? Number(r.attachmentSize) : (r.attachment_size != null ? Number(r.attachment_size) : undefined),
      attachmentMime: r.attachmentMime != null ? String(r.attachmentMime) : (r.attachment_mime != null ? String(r.attachment_mime) : undefined),
    } as MeetingChatMessageResp;
  });
}
