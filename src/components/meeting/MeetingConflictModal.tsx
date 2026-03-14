/**
 * 会议/通话冲突确认弹窗 — 使用 RN Modal 而非 Alert
 * 避免原生 Alert 导致 WebView 失焦、触发 call-ended，从而误关小窗
 */
import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';

export type MeetingConflictModalProps = {
  visible: boolean;
  title: string;
  message: string;
  endAndJoinText: string;
  stayText: string;
  onEndAndJoin: () => void;
  onStay: () => void;
};

export function MeetingConflictModal({
  visible,
  title,
  message,
  endAndJoinText,
  stayText,
  onEndAndJoin,
  onStay,
}: MeetingConflictModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onStay}>
      <Pressable style={styles.backdrop} onPress={onStay}>
        <Pressable style={styles.dialog} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.btnDestructive]} onPress={onEndAndJoin}>
              <Text style={styles.btnDestructiveText}>{endAndJoinText}</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnCancel]} onPress={onStay}>
              <Text style={styles.btnCancelText}>{stayText}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialog: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    minWidth: 280,
    maxWidth: 340,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'flex-end',
  },
  btn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  btnDestructive: {
    backgroundColor: '#e74c3c',
  },
  btnDestructiveText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  btnCancel: {
    backgroundColor: 'transparent',
  },
  btnCancelText: {
    fontSize: 16,
    color: '#666',
  },
});
