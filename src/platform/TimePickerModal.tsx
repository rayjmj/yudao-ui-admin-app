/**
 * 时间选择弹层：默认图二（键盘/数字），可切换图一（钟面）。
 * iOS/Android 用 react-native-paper-dates（defaultInputType='keyboard'），鸿蒙用 TimePickerWheel。
 */
import React from 'react';
import { Platform, Modal, View, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import TimePickerWheel from '@/src/components/TimePickerWheel';

export interface TimePickerModalProps {
  visible: boolean;
  title?: string;
  value: { hours: number; minutes: number };
  onConfirm: (value: { hours: number; minutes: number }) => void;
  onClose: () => void;
}

function TimePickerModalExpo(props: TimePickerModalProps) {
  const { TimePickerModal, registerTranslation, zh, ja } = require('react-native-paper-dates');
  registerTranslation('zh', zh);
  registerTranslation('ja', ja);
  const { t, i18n } = useTranslation();

  const { visible, title, value, onConfirm, onClose } = props;
  const locale = i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : 'zh';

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
      label={title ?? t('common.selectTime')}
      cancelLabel={t('common.cancel')}
      confirmLabel={t('common.confirm')}
      locale={locale}
      use24HourClock
      uppercase={false}
      defaultInputType="keyboard"
    />
  );
}

function TimePickerModalHarmony(props: TimePickerModalProps) {
  const { t } = useTranslation();
  const { visible, title, value, onConfirm, onClose } = props;
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.wrapper} onStartShouldSetResponder={() => true}>
          <TimePickerWheel
            label={title ?? t('common.selectTime')}
            value={value}
            saveLabel={t('common.confirm')}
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
  if ((Platform.OS as string) === 'harmony') return <TimePickerModalHarmony {...p} />;
  return <TimePickerModalExpo {...p} />;
}
