/**
 * 群聊信息页通用编辑弹窗（群名、备注、昵称、公告）
 */
import React from 'react';
import { View, Text, Modal, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { groupInfoStyles as s } from './GroupInfoStyles';

interface GroupInfoEditModalProps {
  visible: boolean;
  title: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  onConfirm: () => void;
  onCancel: () => void;
  multiline?: boolean;
  minHeight?: number;
  cancelText?: string;
  confirmText?: string;
}

export function GroupInfoEditModal({
  visible,
  title,
  value,
  onChangeText,
  placeholder,
  onConfirm,
  onCancel,
  multiline = false,
  minHeight,
  cancelText = '取消',
  confirmText = '确定',
}: GroupInfoEditModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={s.modalOverlay} onPress={onCancel}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.modalContent}
        >
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{title}</Text>
            <SafeTextInput
              style={[s.modalInput, minHeight != null && { minHeight }]}
              value={value}
              onChangeText={onChangeText}
              placeholder={placeholder}
              placeholderTextColor="#999"
              multiline={multiline}
              autoFocus={resolveAutoFocus(true)}
            />
            <View style={s.modalButtons}>
              <Pressable style={s.modalBtn} onPress={onCancel}>
                <Text style={s.modalBtnTextCancel}>{cancelText}</Text>
              </Pressable>
              <Pressable style={s.modalBtn} onPress={onConfirm}>
                <Text style={s.modalBtnTextOk}>{confirmText}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
