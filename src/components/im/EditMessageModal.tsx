/**
 * IM 聊天室编辑消息弹窗
 */
import React from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity, StyleSheet } from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { imRoomStyles as s } from './ImRoomStyles';

export interface EditMessageModalProps {
  visible: boolean;
  editText: string;
  onEditTextChange: (text: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  paddingBottom?: number;
  t: (key: string) => string;
}

export function EditMessageModal({
  visible,
  editText,
  onEditTextChange,
  onConfirm,
  onCancel,
  paddingBottom = 16,
  t,
}: EditMessageModalProps) {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="slide">
      <View style={s.editOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <Pressable style={[s.editBox, { paddingBottom }]} onPress={() => {}}>
          <Text style={s.editTitle}>{t('im.editMessage')}</Text>
          <SafeTextInput
            style={s.editInput}
            value={editText}
            onChangeText={onEditTextChange}
            multiline
            maxLength={2000}
            placeholder={t('im.editPlaceholder')}
            placeholderTextColor="#999"
            autoFocus={resolveAutoFocus(true)}
          />
          <View style={s.editActions}>
            <TouchableOpacity style={s.editBtnCancel} onPress={onCancel}>
              <Text style={s.editBtnCancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.editBtnOk, !editText.trim() && s.editBtnDisabled]}
              onPress={onConfirm}
              disabled={!editText.trim()}
            >
              <Text style={s.editBtnOkText}>{t('common.confirm')}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </View>
    </Modal>
  );
}
