/**
 * IM 聊天室消息长按菜单（复制、转发、删除、引用、多选、撤回、语音转文字）
 */
import React from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { canRecallOrEdit } from '@/src/features/im/roomUtils';
import { imRoomStyles as s } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface MsgActionMenuProps {
  visible: boolean;
  msg: RcMessage | null;
  menuPosition: { x: number; y: number; w: number; h: number } | null;
  menuRenderedHeight: number;
  currentRcUserId: string;
  voiceTranscriptionMap: Record<string, string | 'loading'>;
  winW: number;
  winH: number;
  insets: { top: number; bottom: number };
  onClose: () => void;
  onCopy: () => void;
  onForward: () => void;
  onDelete: () => void;
  onQuote: () => void;
  onMultiSelect: () => void;
  onRecall: () => void;
  onVoiceToText: () => void;
  onCancelVoiceToText: () => void;
  onLayout: (height: number) => void;
  t: (key: string) => string;
}

export function MsgActionMenu({
  visible,
  msg,
  menuPosition,
  menuRenderedHeight,
  currentRcUserId,
  voiceTranscriptionMap,
  winW,
  winH,
  insets,
  onClose,
  onCopy,
  onForward,
  onDelete,
  onQuote,
  onMultiSelect,
  onRecall,
  onVoiceToText,
  onCancelVoiceToText,
  onLayout,
  t,
}: MsgActionMenuProps) {
  if (!visible || !msg) return null;

  const menuWidth = 280;
  const gapAboveBubble = 14;
  let top = menuPosition ? menuPosition.y - menuRenderedHeight - gapAboveBubble : 100;
  const minTop = insets.top + 12;
  const maxTop = winH - menuRenderedHeight - insets.bottom - 20;
  top = Math.max(minTop, Math.min(top, maxTop));
  const leftRaw = menuPosition && menuPosition.w > 0
    ? menuPosition.x + menuPosition.w / 2 - menuWidth / 2
    : menuPosition ? menuPosition.x - menuWidth / 2 : (winW - menuWidth) / 2;
  const left = Math.max(12, Math.min(leftRaw, winW - menuWidth - 12));

  const iconSize = 18;
  const ActionRow = () => (
    <View style={s.msgActionRow}>
      <TouchableOpacity style={s.msgActionItem} onPress={onCopy} activeOpacity={0.6}>
        <IconIon name="copy-outline" size={iconSize} color="#fff" />
        <Text style={s.msgActionLabel}>{t('im.copy')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.msgActionItem} onPress={onForward} activeOpacity={0.6}>
        <IconIon name="arrow-redo-outline" size={iconSize} color="#fff" />
        <Text style={s.msgActionLabel}>{t('im.forward')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.msgActionItem} onPress={onDelete} activeOpacity={0.6}>
        <IconIon name="trash-outline" size={iconSize} color="#fff" />
        <Text style={s.msgActionLabel}>{t('im.delete')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.msgActionItem} onPress={onQuote} activeOpacity={0.6}>
        <IconIon name="chatbubble-outline" size={iconSize} color="#fff" />
        <Text style={s.msgActionLabel}>{t('im.quote')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.msgActionItem} onPress={onMultiSelect} activeOpacity={0.6}>
        <IconIon name="checkbox-outline" size={iconSize} color="#fff" />
        <Text style={s.msgActionLabel}>{t('im.multiSelect')}</Text>
      </TouchableOpacity>
      {msg.u?._id === currentRcUserId && canRecallOrEdit(msg) && (
        <TouchableOpacity style={s.msgActionItem} onPress={onRecall} activeOpacity={0.6}>
          <IconIon name="arrow-undo-outline" size={iconSize} color="#fff" />
          <Text style={s.msgActionLabel}>{t('im.recall')}</Text>
        </TouchableOpacity>
      )}
      {msg.attachments?.some((a) => a.audio_url) && (
        <>
          <TouchableOpacity style={s.msgActionItem} onPress={onVoiceToText} activeOpacity={0.6}>
            <IconIon name="text-outline" size={iconSize} color="#fff" />
            <Text style={s.msgActionLabel}>{t('im.toTextShort')}</Text>
          </TouchableOpacity>
          {msg._id && voiceTranscriptionMap[msg._id] && voiceTranscriptionMap[msg._id] !== 'loading' && (
            <TouchableOpacity style={s.msgActionItem} onPress={onCancelVoiceToText} activeOpacity={0.6}>
              <IconIon name="close-circle-outline" size={iconSize} color="#fff" />
              <Text style={s.msgActionLabel}>{t('im.cancelToTextShort')}</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );

  return (
    <Modal visible transparent animationType="fade">
      <Pressable style={s.actionMenuOverlay} onPress={onClose}>
        <Pressable
          style={[s.msgActionMenuWrap, { top, left, width: menuWidth }]}
          onPress={() => {}}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout;
            if (height > 0 && Math.abs(height - menuRenderedHeight) > 1) onLayout(height);
          }}
        >
          <View style={s.msgActionMenu}>
            <ActionRow />
          </View>
          <View style={s.msgActionArrow} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
