/**
 * 单日期选择弹层：iOS/Android 用 react-native-paper-dates，鸿蒙用 DateSingleCalendar；支持多语言
 */
import React from 'react';
import { Platform, Modal, View, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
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
  const { DatePickerModal, registerTranslation, zh, ja } = require('react-native-paper-dates');
  registerTranslation('zh', zh);
  registerTranslation('ja', ja);
  const { t, i18n } = useTranslation();

  const { visible, title, value, minimumDate, onConfirm, onClose } = props;
  const locale = i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : 'zh';

  const handleConfirm = ({ date }: { date: Date | undefined }) => {
    if (date) onConfirm(date);
    onClose();
  };

  return (
    <DatePickerModal
      locale={locale}
      mode="single"
      visible={visible}
      onDismiss={onClose}
      onConfirm={handleConfirm}
      date={value}
      label={title ?? t('common.selectDateLabel')}
      saveLabel={t('common.confirm')}
      uppercase={false}
      {...(minimumDate && { validRange: { startDate: minimumDate } })}
    />
  );
}

function DatePickerSingleModalHarmony(props: DatePickerSingleModalProps) {
  const { t } = useTranslation();
  const { visible, title, value, minimumDate, onConfirm, onClose } = props;
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.wrapper} onStartShouldSetResponder={() => true}>
          <DateSingleCalendar
            label={title ?? t('common.selectDateLabel')}
            value={value}
            minimumDate={minimumDate}
            saveLabel={t('common.confirm')}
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
  if ((Platform.OS as string) === 'harmony') return <DatePickerSingleModalHarmony {...p} />;
  return <DatePickerSingleModalExpo {...p} />;
}
