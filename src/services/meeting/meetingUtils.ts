/**
 * 会议响应标准化工具，兼容 snake_case 与 camelCase
 */
import type { MeetingParticipant, MeetingResp } from './meetingTypes';

/** 从原始响应中提取字段 */
export function pick<T extends Record<string, unknown>>(raw: T, camel: keyof T, snake: string): unknown {
  return raw[camel] ?? (raw as Record<string, unknown>)[snake];
}

/** 将后端时间转为 ISO 字符串 */
export function toIsoTime(v: unknown): string {
  if (v == null || v === '') return '';
  if (typeof v === 'number') {
    const d = new Date(v > 1e10 ? v : v * 1000);
    return isNaN(d.getTime()) ? '' : d.toISOString();
  }
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? '' : v.toISOString();
  }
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

export function normalizeParticipant(raw: Record<string, unknown>): MeetingParticipant {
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

export function normalizeMeeting(raw: Record<string, unknown>): MeetingResp {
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
