/**
 * Meeting chat: messages, input, send, file upload, danmaku
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import {
  getMeetingChatMessages,
  sendMeetingChatMessage,
  uploadMeetingChatFile,
} from '@/src/services/meeting/online';
import type { MeetingChatMessageResp } from '@/src/services/meeting/online';
import { MAX_IMAGE_SIZE, MAX_FILE_SIZE } from '@/src/features/meeting/roomConstants';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

const DANMAKU_DURATION_MS = 5000;

export function useMeetingChat(meetingId: number) {
  const [chatMessages, setChatMessages] = useState<MeetingChatMessageResp[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [lastReadMessageId, setLastReadMessageId] = useState<number>(0);
  const [chatSending, setChatSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [chatFileSaving, setChatFileSaving] = useState<string | null>(null);
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [lastShownDanmaku, setLastShownDanmaku] = useState<MeetingChatMessageResp | null>(null);
  const [danmakuVisible, setDanmakuVisible] = useState(false);
  const danmakuTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!meetingId || meetingId <= 0) return;
    const poll = async () => {
      try {
        const list = await getMeetingChatMessages(meetingId, { limit: 100 });
        setChatMessages((prev) => {
          if (list.length === 0) return prev;
          const byId = new Map(prev.map((m) => [m.id, m]));
          list.forEach((m) => byId.set(m.id, m));
          return Array.from(byId.values()).sort((a, b) => a.id - b.id);
        });
      } catch {
        /* ignore */
      }
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, [meetingId]);

  const lastMessageId = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1].id : 0;
  const chatMessagesRef = useRef(chatMessages);
  chatMessagesRef.current = chatMessages;

  useEffect(() => {
    if (lastMessageId === 0) {
      setDanmakuVisible(false);
      return;
    }
    const msgs = chatMessagesRef.current;
    const latest = msgs.find((m) => m.id === lastMessageId) ?? msgs[msgs.length - 1];
    setLastShownDanmaku(latest);
    setDanmakuVisible(true);

    if (danmakuTimerRef.current) clearTimeout(danmakuTimerRef.current);
    danmakuTimerRef.current = setTimeout(() => {
      setDanmakuVisible(false);
      danmakuTimerRef.current = null;
    }, DANMAKU_DURATION_MS);

    return () => {
      if (danmakuTimerRef.current) {
        clearTimeout(danmakuTimerRef.current);
        danmakuTimerRef.current = null;
      }
    };
  }, [lastMessageId]);

  const onUploadProgress = useCallback((loaded: number, total: number) => {
    if (total > 0) setUploadProgress(Math.round((loaded / total) * 100));
  }, []);

  const sendChat = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || !meetingId || meetingId <= 0 || chatSending) return;
    setChatSending(true);
    try {
      await sendMeetingChatMessage(meetingId, text);
      setChatInput('');
      Keyboard.dismiss();
      const list = await getMeetingChatMessages(meetingId, { limit: 100 });
      setChatMessages(list);
    } catch {
      throw new Error('send_failed');
    } finally {
      setChatSending(false);
    }
  }, [meetingId, chatInput, chatSending]);

  const onEmojiPress = useCallback((emoji: string) => {
    setChatInput((prev) => prev + emoji);
  }, []);

  const chatUnreadCount = chatMessages.filter((m) => m.id > lastReadMessageId).length;

  const markChatAsRead = useCallback(() => {
    if (chatMessages.length > 0) {
      const maxId = Math.max(...chatMessages.map((m) => m.id));
      setLastReadMessageId((prev) => Math.max(prev, maxId));
    }
  }, [chatMessages]);

  const handlePickImage = useCallback(
    async (t: (k: string) => string) => {
      if (!meetingId || meetingId <= 0 || chatSending) return null;
      setShowEmojiPanel(false);
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.8,
        });
        if (result.canceled || !result.assets?.[0]) return null;
        const a = result.assets[0];
        const fileSize = (a as { fileSize?: number }).fileSize ?? 0;
        if (fileSize > MAX_IMAGE_SIZE) {
          throw new Error(t('meeting.chat.fileTooBig'));
        }
        setChatSending(true);
        setUploadProgress(0);
        const uploadResult = await uploadMeetingChatFile(
          meetingId,
          a.uri,
          a.fileName || 'image.jpg',
          (a as { mimeType?: string }).mimeType || 'image/jpeg',
          onUploadProgress
        );
        if (!uploadResult) throw new Error(t('common.failed'));
        await sendMeetingChatMessage(meetingId, '', {
          msgType: 'IMAGE',
          attachmentUrl: uploadResult.url,
          attachmentName: uploadResult.name,
          attachmentSize: uploadResult.size,
          attachmentMime: uploadResult.mimeType,
        });
        const list = await getMeetingChatMessages(meetingId, { limit: 100 });
        setChatMessages(list);
      } finally {
        setChatSending(false);
        setUploadProgress(0);
      }
    },
    [meetingId, chatSending, onUploadProgress]
  );

  const handlePickFile = useCallback(
    async (t: (k: string) => string) => {
      if (!meetingId || meetingId <= 0 || chatSending) return null;
      setShowEmojiPanel(false);
      try {
        const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
        if (result.canceled || !result.assets?.[0]) return null;
        const a = result.assets[0];
        const fileSize = a.size ?? 0;
        if (fileSize > MAX_FILE_SIZE) {
          throw new Error(t('meeting.chat.fileTooBig'));
        }
        setChatSending(true);
        setUploadProgress(0);
        const uploadResult = await uploadMeetingChatFile(
          meetingId,
          a.uri,
          a.name || 'file',
          a.mimeType || 'application/octet-stream',
          onUploadProgress
        );
        if (!uploadResult) throw new Error(t('common.failed'));
        await sendMeetingChatMessage(meetingId, a.name || '', {
          msgType: 'FILE',
          attachmentUrl: uploadResult.url,
          attachmentName: uploadResult.name,
          attachmentSize: uploadResult.size,
          attachmentMime: uploadResult.mimeType,
        });
        const list = await getMeetingChatMessages(meetingId, { limit: 100 });
        setChatMessages(list);
      } finally {
        setChatSending(false);
        setUploadProgress(0);
      }
    },
    [meetingId, chatSending, onUploadProgress]
  );

  return {
    chatMessages,
    chatInput,
    setChatInput,
    chatSending,
    uploadProgress,
    chatFileSaving,
    setChatFileSaving,
    showEmojiPanel,
    setShowEmojiPanel,
    chatUnreadCount,
    lastShownDanmaku,
    danmakuVisible,
    sendChat,
    onEmojiPress,
    markChatAsRead,
    handlePickImage,
    handlePickFile,
    setChatMessages,
  };
}
