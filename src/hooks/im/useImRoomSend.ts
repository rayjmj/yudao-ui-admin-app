import { useCallback } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import {
  sendMessage,
  createDm,
  getRcFileProxyUrl,
  type RcMessage,
} from '@/src/services/im/rocketChat';
import { getToken } from '@/src/store/auth';
import { clearDraft } from '@/src/utils/imDrafts';
import { saveRecentSent } from '@/src/utils/imRecentSent';
import { addToSendQueue } from '@/src/utils/imSendQueue';
import {
  setCachedRoomMessages,
  setRoomMessagesMemory,
} from '@/src/services/im/imCache';

export interface UseImRoomSendParams {
  roomId: string | undefined;
  resolvedRoomId: string | null;
  setResolvedRoomId: (v: string | null) => void;
  otherUserId: string | undefined;
  type: string;
  effectiveRoomId: string;
  isNewChat: boolean;
  input: string;
  setInput: (v: React.SetStateAction<string>) => void;
  sending: boolean;
  setSending: (v: boolean) => void;
  setUploadProgress: (v: number) => void;
  quotedMsg: RcMessage | null;
  setQuotedMsg: (v: React.SetStateAction<RcMessage | null>) => void;
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>;
  loadHistory: () => void;
  t: (key: string) => string;
  isOnline: boolean;
}

export interface UseImRoomSendResult {
  ensureRoomId: () => Promise<string | null>;
  handleSend: () => Promise<void>;
  appendUploaded: (msg: RcMessage | null, rid?: string) => void;
  getRcFileUrl: (path?: string) => string;
  getRcImageSource: (path?: string) => { uri: string } | undefined;
  onUploadProgress: (loaded: number, total: number) => void;
}

export function useImRoomSend({
  roomId,
  resolvedRoomId,
  setResolvedRoomId,
  otherUserId,
  type,
  effectiveRoomId,
  isNewChat,
  input,
  setInput,
  sending,
  setSending,
  setUploadProgress,
  quotedMsg,
  setQuotedMsg,
  setMessages,
  loadHistory,
  t,
  isOnline,
}: UseImRoomSendParams): UseImRoomSendResult {
  const ensureRoomId = useCallback(async (): Promise<string | null> => {
    if (roomId && roomId !== 'new') return roomId;
    if (resolvedRoomId) return resolvedRoomId;
    if (!otherUserId || type !== 'd') return null;
    const res = await createDm(Number(otherUserId));
    if (!res?.roomId) return null;
    setResolvedRoomId(res.roomId);
    return res.roomId;
  }, [roomId, resolvedRoomId, otherUserId, type]);

  const getRcFileUrl = useCallback((path?: string): string => {
    if (!path) return '';
    return getRcFileProxyUrl(path, getToken() ?? undefined);
  }, []);

  const getRcImageSource = useCallback(
    (path?: string): { uri: string } | undefined => {
      const uri = getRcFileUrl(path);
      if (!uri) return undefined;
      return { uri };
    },
    [getRcFileUrl]
  );

  const onUploadProgress = useCallback((loaded: number, total: number) => {
    if (total > 0) setUploadProgress(Math.round((loaded / total) * 100));
  }, [setUploadProgress]);

  const appendUploaded = useCallback(
    (msg: RcMessage | null, rid?: string) => {
      if (msg) {
        setMessages((p) => {
          const next = [msg, ...p];
          const roomRidInner = rid ?? (effectiveRoomId !== 'new' ? effectiveRoomId : null);
          if (roomRidInner) {
            const roomType = type || 'd';
            setRoomMessagesMemory(roomRidInner, roomType, next);
            setCachedRoomMessages(roomRidInner, roomType, next);
          }
          return next;
        });
        const roomRid = rid ?? (effectiveRoomId !== 'new' ? effectiveRoomId : null);
        if (roomRid) {
          const preview =
            msg.msg?.trim() ||
            (msg.attachments?.some((a) => a.image_url) ? t('im.imageLabel') : t('im.fileLabel'));
          void saveRecentSent(roomRid, preview, msg.ts, 'text').then(() => {
            DeviceEventEmitter.emit('ImRecentSentChanged', { rid: roomRid });
          });
          if (isNewChat) {
            setRoomMessagesMemory(roomRid, 'd', [msg]);
            setCachedRoomMessages(roomRid, 'd', [msg]);
          }
        }
      } else {
        loadHistory();
      }
    },
    [effectiveRoomId, isNewChat, type, setMessages, loadHistory, t]
  );

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    setSending(true);
    setInput('');
    try {
      const rid = await ensureRoomId();
      if (!rid) {
        Alert.alert(t('common.tip'), t('im.imNotReady'));
        setInput(text);
        return;
      }
      let textToSend = text;
      if (quotedMsg) {
        const q = quotedMsg.msg?.slice(0, 50) || '[引用]';
        textToSend = `「引用」${q}${(quotedMsg.msg?.length ?? 0) > 50 ? '…' : ''}\n\n${text}`;
        setQuotedMsg(null);
      }
      const msg = await sendMessage(rid, textToSend);
      if (msg) {
        setMessages((p) => {
          const next = [msg, ...p];
          const roomType = type || 'd';
          setRoomMessagesMemory(rid, roomType, next);
          setCachedRoomMessages(rid, roomType, next);
          return next;
        });
        clearDraft(rid);
        if (otherUserId) clearDraft(`new:${otherUserId}`);
        await saveRecentSent(rid, textToSend, msg.ts, 'text');
        DeviceEventEmitter.emit('ImRecentSentChanged', { rid });
      } else {
        addToSendQueue(rid, textToSend).catch(() => {});
        setInput('');
        Alert.alert(t('common.tip'), t('im.addedToQueue'));
      }
    } finally {
      setSending(false);
    }
  }, [
    input,
    sending,
    isOnline,
    ensureRoomId,
    quotedMsg,
    setQuotedMsg,
    setInput,
    setMessages,
    type,
    otherUserId,
    t,
  ]);

  return {
    ensureRoomId,
    handleSend,
    appendUploaded,
    getRcFileUrl,
    getRcImageSource,
    onUploadProgress,
  };
}
