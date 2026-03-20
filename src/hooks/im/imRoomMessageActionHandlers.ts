/**
 * IM 聊天室消息操作逻辑：复制、转发、删除、引用、多选、撤回、语音转文字、编辑
 */
import React from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import {
  deleteMessage,
  updateMessage,
  getRcFileProxyUrl,
} from '@/src/services/im/rocketChat';
import { getToken } from '@/src/store/auth';
import { recognizeSpeechByUrl } from '@/src/services/speech';
import { setPendingForwardPayload, extractForwardText } from '@/src/utils/imForwardPayload';
import { saveRecallPlaceholder } from '@/src/utils/imRecallPlaceholders';
import type { RcMessage } from '@/src/services/im/rocketChat';
import { addDeletedMsgIds } from '@/src/utils/imDeletedMessages';
import { markConversationNeedsListResort } from '@/src/utils/imPendingListResort';
import { getRoomMessagesMemory, setRoomMessagesMemory, setCachedRoomMessages } from '@/src/services/im/imCache';
import { localDb } from '@/src/services/localDb';
import type { RecallPlaceholder } from '@/src/utils/imRecallPlaceholders';

export function getMessageEditableText(
  m: RcMessage,
  t: (key: string) => string
): string {
  let text = m.msg || '';
  if (m.attachments?.length) {
    const parts = m.attachments.map((a) => a.description || a.title || t('im.attachmentLabel'));
    if (text) text += '\n' + parts.join('\n');
    else text = parts.join('\n');
  }
  return text;
}

export async function executeCopy(
  msg: RcMessage | null,
  closeMenu: () => void,
  t: (key: string) => string
): Promise<void> {
  closeMenu();
  if (!msg) return;
  const text = getMessageEditableText(msg, t);
  if (!text.trim()) {
    Alert.alert(t('common.tip'), t('im.noTextToCopy'));
    return;
  }
  try {
    const { setStringAsync } = await import('@/src/platform/clipboard');
    await setStringAsync(text.trim());
  } catch {
    Alert.alert(t('common.tip'), t('im.copyFailed'));
  }
}

export function executeForward(
  msg: RcMessage | null,
  closeMenu: () => void,
  avatarMapRef: React.MutableRefObject<Record<string, string>>,
  router: { push: (path: string) => void }
): void {
  closeMenu();
  if (!msg) return;
  const rcUsername = msg.u?.username ?? '';
  const avatarMap = avatarMapRef.current;
  setPendingForwardPayload({
    messages: [
      {
        msg: extractForwardText(msg),
        attachments: msg.attachments,
        u: msg.u,
        avatar: avatarMap[rcUsername] || undefined,
      },
    ],
  });
  router.push('/im/forward');
}

export async function executeDelete(
  msg: RcMessage | null,
  closeMenu: () => void,
  roomId: string | undefined,
  currentRcUserId: string,
  isOnline: boolean,
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>,
  t: (key: string) => string,
  roomType?: string
): Promise<void> {
  closeMenu();
  if (!msg || !roomId || roomId === 'new') return;
  // 微信式删除：仅在本地隐藏消息，不影响其他端与对方视图
  const effectiveRoomType = roomType || 'd';
  await addDeletedMsgIds(roomId, [msg._id]);
  localDb.deleteMessage(msg._id).catch(() => {});
  setMessages((p) => p.filter((m) => m._id !== msg._id));
  // 同步更新内存缓存，确保 ImMessageDeleted 处理器读到的列表已排除被删消息
  const memCache = getRoomMessagesMemory(roomId, effectiveRoomType);
  if (memCache) {
    const filtered = memCache.filter((m) => m._id !== msg._id);
    setRoomMessagesMemory(roomId, effectiveRoomType, filtered);
  }
  try {
    const { clearRecentSent } = await import('@/src/utils/imRecentSent');
    await clearRecentSent(roomId);
      DeviceEventEmitter.emit('ImRecentSentChanged', { rid: roomId });
    markConversationNeedsListResort(roomId, effectiveRoomType);
    DeviceEventEmitter.emit('ImMessageDeleted', { rid: roomId, roomType: effectiveRoomType });
  } catch {
    // ignore
  }
}

export function executeQuote(
  msg: RcMessage | null,
  closeMenu: () => void,
  setQuotedMsg: React.Dispatch<React.SetStateAction<RcMessage | null>>,
  inputRef: React.RefObject<{ focus: () => void } | null>
): void {
  closeMenu();
  if (!msg) return;
  setQuotedMsg(msg);
  setTimeout(() => inputRef.current?.focus(), 100);
}

export function executeMultiSelect(
  msg: RcMessage | null,
  closeMenu: () => void,
  setMultiSelectMode: React.Dispatch<React.SetStateAction<boolean>>,
  setSelectedMsgIds: React.Dispatch<React.SetStateAction<Set<string>>>
): void {
  closeMenu();
  if (!msg) return;
  setMultiSelectMode(true);
  setSelectedMsgIds(new Set([msg._id]));
}

export async function executeRecall(
  msg: RcMessage | null,
  closeMenu: () => void,
  roomId: string | undefined,
  isOnline: boolean,
  getMessageEditableTextFn: (m: RcMessage) => string,
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>,
  t: (key: string) => string,
  roomType: string
): Promise<void> {
  closeMenu();
  if (!msg || !roomId || roomId === 'new') return;
  if (!isOnline) {
    Alert.alert(t('common.tip'), t('im.networkUnavailable'));
    return;
  }
  const originalText = getMessageEditableTextFn(msg);
  try {
    const ok = await deleteMessage(msg._id, roomId);
    if (ok) {
      const placeholder: RecallPlaceholder = {
        _id: `recall_${msg._id}`,
        t: 'recalled',
        msg: originalText,
        ts: msg.ts,
        u: msg.u,
        recalledAt: new Date().toISOString(),
      };
      localDb.markMessageRecalled(msg._id, t('im.recallMessage')).catch(() => {});
      setMessages((p) => {
        const next = p.map((m) => (m._id === msg._id ? placeholder : m));
        const type = roomType || 'd';
        setRoomMessagesMemory(roomId, type, next);
        setCachedRoomMessages(roomId, type, next);
        return next;
      });
      await saveRecallPlaceholder(roomId, placeholder);
      const { clearRecentSent } = await import('@/src/utils/imRecentSent');
      await clearRecentSent(roomId);
      const { notifyMessageRecalled } = await import('@/src/utils/imRecallNotify');
      notifyMessageRecalled(roomId);
    } else {
      Alert.alert(t('common.tip'), t('im.recallFailed'));
    }
  } catch {
    Alert.alert(t('common.tip'), t('im.recallFailed'));
  }
}

export async function executeVoiceToText(
  msg: RcMessage | null,
  closeMenu: () => void,
  setVoiceTranscriptionMap: React.Dispatch<
    React.SetStateAction<Record<string, string | 'loading'>>
  >,
  t: (key: string) => string
): Promise<void> {
  closeMenu();
  if (!msg?.attachments?.length) return;
  const audioAtt = msg.attachments.find((a) => a.audio_url);
  if (!audioAtt?.audio_url) return;
  const msgId = msg._id;
  setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: 'loading' }));
  try {
    const fullUrl = getRcFileProxyUrl(audioAtt.audio_url, getToken() ?? undefined);
    const text = await recognizeSpeechByUrl(fullUrl);
    setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: text?.trim() || '' }));
  } catch (e) {
    setVoiceTranscriptionMap((p) => ({ ...p, [msgId]: '' }));
    Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('im.voiceToTextFailed'));
  }
}

export function executeCancelVoiceToText(
  msg: RcMessage | null,
  closeMenu: () => void,
  setVoiceTranscriptionMap: React.Dispatch<
    React.SetStateAction<Record<string, string | 'loading'>>
  >
): void {
  closeMenu();
  if (!msg) return;
  setVoiceTranscriptionMap((p) => {
    const next = { ...p };
    delete next[msg._id];
    return next;
  });
}

export function executeReEdit(
  recalledText: string,
  setInput: React.Dispatch<React.SetStateAction<string>>,
  inputRef: React.RefObject<{ focus: () => void } | null>
): void {
  setInput(recalledText);
  setTimeout(() => inputRef.current?.focus(), 100);
}

export async function executeEditConfirm(
  editMsg: RcMessage | null,
  editText: string,
  roomId: string | undefined,
  isOnline: boolean,
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>,
  setEditMsg: React.Dispatch<React.SetStateAction<RcMessage | null>>,
  setEditText: React.Dispatch<React.SetStateAction<string>>,
  t: (key: string) => string
): Promise<void> {
  if (!editMsg || !roomId || roomId === 'new') return;
  const text = editText.trim();
  if (!text) {
    Alert.alert(t('common.tip'), t('im.enterEditContent'));
    return;
  }
  if (text === (editMsg.msg || '')) {
    setEditMsg(null);
    setEditText('');
    return;
  }
  if (!isOnline) {
    Alert.alert(t('common.tip'), t('im.networkUnavailable'));
    return;
  }
  try {
    const updated = await updateMessage(editMsg._id, roomId, text);
    setEditMsg(null);
    setEditText('');
    if (updated) {
      localDb.upsertMessages([{
        id: editMsg._id,
        rid: roomId,
        ts: editMsg.ts,
        msg: text,
        msg_type: editMsg.t ?? null,
        sender_id: editMsg.u?._id ?? null,
        sender_username: editMsg.u?.username ?? null,
        sender_name: editMsg.u?.name ?? null,
        edited_at: updated.editedAt ?? null,
        attachments_json: editMsg.attachments ? JSON.stringify(editMsg.attachments) : null,
        file_json: editMsg.file ? JSON.stringify(editMsg.file) : null,
        extra_json: editMsg.extra ? JSON.stringify(editMsg.extra) : null,
        status: 'edited',
      }]).catch(() => {});
      setMessages((p) =>
        p.map((m) =>
          m._id === editMsg._id
            ? { ...m, msg: text, editedAt: updated.editedAt ?? m.editedAt }
            : m
        )
      );
    } else {
      Alert.alert(t('common.tip'), t('im.editFailed'));
    }
  } catch {
    Alert.alert(t('common.tip'), t('im.editFailed'));
  }
}
