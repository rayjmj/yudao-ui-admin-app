import React from 'react';
import { Alert } from 'react-native';
import { setPendingForwardPayload, extractForwardText } from '@/src/utils/imForwardPayload';
import { deleteMessage } from '@/src/services/im/rocketChat';
import { MultiSelectBar } from './MultiSelectBar';
import type { RcMessage } from '@/src/services/im/rocketChat';

interface ImRoomMultiSelectBarProps {
  selectedCount: number;
  selectedMsgIds: Set<string>;
  messages: RcMessage[];
  roomId: string;
  currentRcUserId: string;
  isOnline: boolean;
  avatarMapRef: React.MutableRefObject<Record<string, string>>;
  paddingBottom: number;
  t: (key: string) => string;
  onCancel: () => void;
  onDeleteComplete: (deletedIds: string[]) => void;
  onForwardComplete: () => void;
}

export function ImRoomMultiSelectBar({
  selectedCount,
  selectedMsgIds,
  messages,
  roomId,
  currentRcUserId,
  isOnline,
  avatarMapRef,
  paddingBottom,
  t,
  onCancel,
  onDeleteComplete,
  onForwardComplete,
}: ImRoomMultiSelectBarProps) {
  const handleDelete = async () => {
    if (selectedMsgIds.size === 0) return;
    const ids = Array.from(selectedMsgIds);
    const self = ids.every((id) => {
      const m = messages.find((mm) => mm._id === id);
      return m?.u?._id === currentRcUserId;
    });
    if (!self) {
      Alert.alert(t('common.tip'), t('im.onlyDeleteOwn'));
      return;
    }
    if (!isOnline) {
      Alert.alert(t('common.tip'), t('im.networkUnavailable'));
      return;
    }
    if (!roomId || roomId === 'new') return;
    const deletedIds: string[] = [];
    let failureMsg: string | null = null;
    for (const id of ids) {
      try {
        const ok = await deleteMessage(id, roomId);
        if (ok) deletedIds.push(id);
        else failureMsg = failureMsg ?? t('im.deleteFailed');
      } catch (e) {
        failureMsg =
          e instanceof Error && e.message && e.message !== 'DELETE_FAILED'
            ? e.message
            : t('im.deleteFailed');
      }
    }
    onDeleteComplete(deletedIds);
    if (failureMsg) Alert.alert(t('common.tip'), failureMsg);
  };

  const handleForward = () => {
    const toForward = messages.filter((m) => selectedMsgIds.has(m._id));
    if (toForward.length === 0) return;
    setPendingForwardPayload({
      messages: toForward.map((m) => {
        const rcUsername = m.u?.username ?? '';
        return {
          msg: extractForwardText(m),
          attachments: m.attachments,
          u: m.u,
          avatar: avatarMapRef.current[rcUsername] || undefined,
        };
      }),
    });
    onForwardComplete();
  };

  return (
    <MultiSelectBar
      selectedCount={selectedCount}
      onCancel={onCancel}
      onDelete={handleDelete}
      onForward={handleForward}
      paddingBottom={paddingBottom}
      t={t}
    />
  );
}
