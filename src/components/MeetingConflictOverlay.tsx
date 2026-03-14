/**
 * 会议/通话冲突确认弹窗 — 独立于 MeetingFloatingOverlay 渲染在根布局
 * 避免内嵌在 overlay 内导致重渲染、弹窗不显示或误关小窗
 */
import React, { useRef, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

export function MeetingConflictOverlay() {
  const meeting = useMeetingContextOptional();
  const conflictModal = meeting?.conflictModal;
  const handlingRef = useRef(false);

  const onStay = useCallback(() => {
    if (handlingRef.current) return;
    handlingRef.current = true;
    try {
      meeting?.onConflictStay?.();
    } finally {
      setTimeout(() => { handlingRef.current = false; }, 300);
    }
  }, [meeting]);

  const onEndAndJoin = useCallback(() => {
    if (handlingRef.current) return;
    handlingRef.current = true;
    try {
      meeting?.onConflictEndAndJoin?.();
    } finally {
      setTimeout(() => { handlingRef.current = false; }, 300);
    }
  }, [meeting]);

  if (!conflictModal) return null;

  return (
    <View style={styles.backdrop} pointerEvents="box-none" collapsable={false}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onStay} />
      <View style={styles.dialog} onStartShouldSetResponder={() => true}>
        <Text style={styles.title}>{conflictModal.title}</Text>
        <Text style={styles.message}>{conflictModal.message}</Text>
        <View style={styles.actions}>
          <Pressable style={[styles.btn, styles.btnDestructive]} onPress={onEndAndJoin}>
            <Text style={styles.btnDestructiveText}>{conflictModal.endAndJoinText}</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnCancel]} onPress={onStay}>
            <Text style={styles.btnCancelText}>{conflictModal.stayText}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999999,
    elevation: 999999,
  },
  dialog: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    minWidth: 280,
    maxWidth: 340,
    margin: 24,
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
