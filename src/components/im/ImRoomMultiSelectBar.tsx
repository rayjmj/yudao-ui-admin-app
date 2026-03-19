import React from 'react';
import { Alert } from 'react-native';
import { setPendingForwardPayload, extractForwardText } from '@/src/utils/imForwardPayload';
import { MultiSelectBar } from './MultiSelectBar';
import type { RcMessage } from '@/src/services/im/rocketChat';
import { addDeletedMsgIds } from '@/src/utils/imDeletedMessages';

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
    if (!roomId || roomId === 'new') return;
    // 微信式删除：允许删除任意消息，仅在本地隐藏并记录
    await addDeletedMsgIds(roomId, ids);
    onDeleteComplete(ids);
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
