import { useState } from 'react';
import type { MeetingResp } from '@/src/services/meeting/online';

export interface UseImRoomStateParams {
  initialHeaderName: string;
}

export interface UseImRoomStateResult {
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  sending: boolean;
  setSending: React.Dispatch<React.SetStateAction<boolean>>;
  uploadProgress: number;
  setUploadProgress: React.Dispatch<React.SetStateAction<number>>;
  showPanel: boolean;
  setShowPanel: React.Dispatch<React.SetStateAction<boolean>>;
  showEmojiPanel: boolean;
  setShowEmojiPanel: React.Dispatch<React.SetStateAction<boolean>>;
  previewUrl: string | null;
  setPreviewUrl: React.Dispatch<React.SetStateAction<string | null>>;
  voiceMode: boolean;
  setVoiceMode: React.Dispatch<React.SetStateAction<boolean>>;
  meetings: MeetingResp[];
  setMeetings: React.Dispatch<React.SetStateAction<MeetingResp[]>>;
  isOnline: boolean;
  setIsOnline: React.Dispatch<React.SetStateAction<boolean>>;
  showCallTypeSheet: boolean;
  setShowCallTypeSheet: React.Dispatch<React.SetStateAction<boolean>>;
  callStarting: boolean;
  setCallStarting: React.Dispatch<React.SetStateAction<boolean>>;
  joiningGroupCall: boolean;
  setJoiningGroupCall: React.Dispatch<React.SetStateAction<boolean>>;
  groupMemberNames: string[];
  setGroupMemberNames: React.Dispatch<React.SetStateAction<string[]>>;
  recallTick: number;
  setRecallTick: React.Dispatch<React.SetStateAction<number>>;
  resolvedRoomId: string | null;
  setResolvedRoomId: React.Dispatch<React.SetStateAction<string | null>>;
  headerName: string;
  setHeaderName: React.Dispatch<React.SetStateAction<string>>;
  currentRcUserId: string;
  setCurrentRcUserId: React.Dispatch<React.SetStateAction<string>>;
}

export function useImRoomState({ initialHeaderName }: UseImRoomStateParams): UseImRoomStateResult {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showPanel, setShowPanel] = useState(false);
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  const [meetings, setMeetings] = useState<MeetingResp[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [showCallTypeSheet, setShowCallTypeSheet] = useState(false);
  const [callStarting, setCallStarting] = useState(false);
  const [joiningGroupCall, setJoiningGroupCall] = useState(false);
  const [groupMemberNames, setGroupMemberNames] = useState<string[]>([]);
  const [recallTick, setRecallTick] = useState(0);
  const [resolvedRoomId, setResolvedRoomId] = useState<string | null>(null);
  const [headerName, setHeaderName] = useState(initialHeaderName);
  const [currentRcUserId, setCurrentRcUserId] = useState('');

  return {
    input,
    setInput,
    sending,
    setSending,
    uploadProgress,
    setUploadProgress,
    showPanel,
    setShowPanel,
    showEmojiPanel,
    setShowEmojiPanel,
    previewUrl,
    setPreviewUrl,
    voiceMode,
    setVoiceMode,
    meetings,
    setMeetings,
    isOnline,
    setIsOnline,
    showCallTypeSheet,
    setShowCallTypeSheet,
    callStarting,
    setCallStarting,
    joiningGroupCall,
    setJoiningGroupCall,
    groupMemberNames,
    setGroupMemberNames,
    recallTick,
    setRecallTick,
    resolvedRoomId,
    setResolvedRoomId,
    headerName,
    setHeaderName,
    currentRcUserId,
    setCurrentRcUserId,
  };
}
