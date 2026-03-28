/**
 * 在线会议 API 服务
 * 对接后端 /system/meeting/* 接口
 * 兼容后端 snake_case 与 camelCase
 */
export {
  type MeetingParticipant,
  type MeetingResp,
  type MeetingTokenResp,
  type MeetingSummaryResp,
  type MeetingTranscriptionResp,
  type CreateMeetingReq,
  type GroupCallStartResp,
  type MeetingRecordingVO,
  type RecordingStatusResp,
  type MeetingChatMessageResp,
  type MeetingChatUploadResult,
  type MeetingChatUploadProgressCallback,
} from './meetingTypes';

export { createMeeting } from './meetingCreate';

export {
  getMyMeetings,
  getMeetingsByConversation,
  getMeetingsByConversationRid,
} from './meetingList';

export {
  getMeeting,
  updateMeeting,
  cancelMeeting,
  inviteMeetingParticipants,
  getMeetingToken,
  refreshMeetingToken,
  leaveMeeting,
  muteMeetingParticipant,
  removeMeetingParticipant,
  getTranscriptions,
  generateSummary,
  getMeetingSummaries,
  startRecording,
  stopRecording,
  getRecordingStatus,
  getMeetingRecordings,
  uploadMeetingChatFile,
  sendMeetingChatMessage,
  getMeetingChatMessages,
} from './meetingDetail';

export {
  startGroupCall,
  joinGroupCall,
  leaveGroupCall,
} from './meetingJoin';
