/**
 * 单日期选择弹层：iOS/Android 用 react-native-paper-dates，鸿蒙用 DateSingleCalendar
 */
import React from 'react';
import { Platform, Modal, View, Pressable, StyleSheet } from 'react-native';
import DateSingleCalendar from '@/src/components/DateSingleCalendar';

export interface DatePickerSingleModalProps {
  visible: boolean;
  title?: string;
  value: Date;
  minimumDate?: Date;
  onConfirm: (date: Date) => void;
  onClose: () => void;
}

function DatePickerSingleModalExpo(props: DatePickerSingleModalProps) {
  const { DatePickerModal, registerTranslation, zh } = require('react-native-paper-dates');
  registerTranslation('zh', zh);

  const { visible, title = '选择日期', value, minimumDate, onConfirm, onClose } = props;

  const handleConfirm = ({ date }: { date: Date | undefined }) => {
    if (date) onConfirm(date);
    onClose();
  };

  return (
    <DatePickerModal
      locale="zh"
      mode="single"
      visible={visible}
      onDismiss={onClose}
      onConfirm={handleConfirm}
      date={value}
      label={title}
      saveLabel="确定"
      uppercase={false}
      {...(minimumDate && { validRange: { startDate: minimumDate } })}
    />
  );
}

function DatePickerSingleModalHarmony(props: DatePickerSingleModalProps) {
  const { visible, title = '选择日期', value, minimumDate, onConfirm, onClose } = props;
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.wrapper} onStartShouldSetResponder={() => true}>
          <DateSingleCalendar
            label={title}
            value={value}
            minimumDate={minimumDate}
            saveLabel="确定"
            onSelect={onConfirm}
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  wrapper: {
    width: '100%',
    maxWidth: 340,
  },
});

export default function DatePickerSingleModal(p: DatePickerSingleModalProps) {
  if (Platform.OS === 'harmony') return <DatePickerSingleModalHarmony {...p} />;
  return <DatePickerSingleModalExpo {...p} />;
}
