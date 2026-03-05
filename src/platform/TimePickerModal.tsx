/**
 * 时间选择弹层：iOS/Android 用 react-native-paper-dates，鸿蒙用 TimePickerWheel
 */
import React from 'react';
import { Platform, Modal, View, Pressable, StyleSheet } from 'react-native';
import TimePickerWheel from '@/src/components/TimePickerWheel';

export interface TimePickerModalProps {
  visible: boolean;
  title?: string;
  value: { hours: number; minutes: number };
  onConfirm: (value: { hours: number; minutes: number }) => void;
  onClose: () => void;
}

function TimePickerModalExpo(props: TimePickerModalProps) {
  const { TimePickerModal, registerTranslation, zh } = require('react-native-paper-dates');
  registerTranslation('zh', zh);

  const { visible, title = '选择时间', value, onConfirm, onClose } = props;

  return (
    <TimePickerModal
      visible={visible}
      onDismiss={onClose}
      onConfirm={(v: { hours: number; minutes: number }) => {
        onConfirm(v);
        onClose();
      }}
      hours={value.hours}
      minutes={value.minutes}
      label={title}
      cancelLabel="取消"
      confirmLabel="确定"
      locale="zh"
      use24HourClock
      uppercase={false}
    />
  );
}

function TimePickerModalHarmony(props: TimePickerModalProps) {
  const { visible, title = '选择时间', value, onConfirm, onClose } = props;
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.wrapper} onStartShouldSetResponder={() => true}>
          <TimePickerWheel
            label={title}
            value={value}
            saveLabel="确定"
            onConfirm={onConfirm}
            onDismiss={onClose}
          />
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 20,
  },
  wrapper: {
    width: '100%',
    maxWidth: 320,
  },
});

export default function TimePickerModalPlatform(p: TimePickerModalProps) {
  if (Platform.OS === 'harmony') return <TimePickerModalHarmony {...p} />;
  return <TimePickerModalExpo {...p} />;
}
