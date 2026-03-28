/**
 * 会议详情、录制、聊天 API
 */
import { Platform } from 'react-native';
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { get, post, put } from '../api';
import {
  type MeetingResp,
  type MeetingTokenResp,
  type MeetingTranscriptionResp,
  type MeetingSummaryResp,
  type MeetingRecordingVO,
  type RecordingStatusResp,
  type MeetingChatMessageResp,
  type MeetingChatUploadResult,
  type MeetingChatUploadProgressCallback,
} from './meetingTypes';
import { normalizeMeeting } from './meetingUtils';

export async function getMeeting(id: number): Promise<MeetingResp> {
  const raw = await get<Record<string, unknown> | null>('/system/meeting/get', { id });
  return normalizeMeeting(raw && typeof raw === 'object' ? raw : {});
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

export async function inviteMeetingParticipants(
  meetingId: number,
  userIds: number[]
): Promise<void> {
  await post('/system/meeting/invite', { meetingId, userIds });
}

export async function getMeetingToken(
  id: number,
  languagePref?: string
): Promise<MeetingTokenResp> {
  return post<MeetingTokenResp>(`/system/meeting/token?id=${id}`, {
    languagePref,
  });
}

/**
 * 刷新会议 Token（长会议中 Token 即将过期时调用）
 * 后端接口：POST /system/meeting/refresh-token?id={id}
 * 若后端未实现此接口，回退到 getMeetingToken
 */
export async function refreshMeetingToken(
  id: number,
  languagePref?: string
): Promise<MeetingTokenResp> {
  try {
    return await post<MeetingTokenResp>(`/system/meeting/refresh-token?id=${id}`, {
      languagePref,
    });
  } catch {
    return getMeetingToken(id, languagePref);
  }
}

export async function leaveMeeting(id: number): Promise<void> {
  await post(`/system/meeting/leave?id=${id}`);
}

export async function muteMeetingParticipant(
  meetingId: number,
  participantIdentity: string
): Promise<void> {
  await post('/system/meeting/mute-participant', {
    meetingId,
    participantIdentity,
  });
}

export async function removeMeetingParticipant(
  meetingId: number,
  participantIdentity: string
): Promise<void> {
  await post('/system/meeting/remove-participant', {
    meetingId,
    participantIdentity,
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
