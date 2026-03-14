/**
 * 在线会议 API 类型定义
 */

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
  startTime: string | number;
  endTime: string | number;
  participants?: { userId: number; role?: string; languagePref?: string }[];
  imConversationId?: number;
  imConversationRid?: string;
  isRecurring?: boolean;
  recurrenceRule?: string;
  extra?: string;
}

export interface GroupCallStartResp {
  callId: number;
  mode: string;
  roomName: string;
  token: string;
  serverUrl: string;
}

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
