/**
 * 日期范围选择弹层抽象：iOS/Android 用 react-native-paper-dates，鸿蒙用简单 Modal+输入占位。
 */
import React, { useState, useEffect } from 'react';
import { Platform, Modal, View, Text, Pressable, TextInput, StyleSheet } from 'react-native';

export interface DateRangePickerModalProps {
  visible: boolean;
  title?: string;
  value: [string, string] | null;
  onConfirm: (range: [string, string]) => void;
  onClear?: () => void;
  onClose: () => void;
}

function DateRangePickerModalExpo(props: DateRangePickerModalProps) {
  const Component = require('@/components/DateRangePickerModal').default;
  return <Component {...props} />;
}

function DateRangePickerModalHarmony({
  visible,
  title = '到达日期',
  value,
  onConfirm,
  onClose,
}: DateRangePickerModalProps) {
  const [start, setStart] = useState(value?.[0] ?? '');
  const [end, setEnd] = useState(value?.[1] ?? '');

  useEffect(() => {
    if (visible) {
      setStart(value?.[0] ?? '');
      setEnd(value?.[1] ?? '');
    }
  }, [visible, value]);

  const handleConfirm = () => {
    const a = start.trim() || end.trim();
    const b = end.trim() || start.trim();
    if (a && b) {
      const sorted = [a, b].sort();
      onConfirm([sorted[0], sorted[1]]);
    }
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.box} onStartShouldSetResponder={() => true}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>鸿蒙暂用文本输入 YYYY-MM-DD</Text>
          <TextInput
            style={styles.input}
            placeholder="开始日期 YYYY-MM-DD"
            placeholderTextColor="#999"
            value={start}
            onChangeText={setStart}
          />
          <TextInput
            style={styles.input}
            placeholder="结束日期 YYYY-MM-DD"
            placeholderTextColor="#999"
            value={end}
            onChangeText={setEnd}
          />
          <View style={styles.actions}>
            <Pressable style={styles.btn} onPress={onClose}>
              <Text style={styles.btnTextCancel}>取消</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnPrimary]} onPress={handleConfirm}>
              <Text style={styles.btnText}>确定</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  box: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    minWidth: 280,
  },
  title: { fontSize: 17, fontWeight: '600', marginBottom: 8 },
  hint: { fontSize: 12, color: '#999', marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  btn: { paddingVertical: 10, paddingHorizontal: 16 },
  btnPrimary: { backgroundColor: '#1E6FFF', borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 15 },
  btnTextCancel: { color: '#666', fontSize: 15 },
});

export default function DateRangePickerModal(props: DateRangePickerModalProps) {
  if (Platform.OS === 'harmony') return <DateRangePickerModalHarmony {...props} />;
  return <DateRangePickerModalExpo {...props} />;
}
