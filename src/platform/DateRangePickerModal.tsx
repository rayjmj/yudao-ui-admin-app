/**
 * 日期范围选择弹层抽象：iOS/Android 用 react-native-paper-dates，鸿蒙用 DateRangeCalendar（同 iOS 风格）；支持多语言
 */
import React from 'react';
import { Platform, Modal, View, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import DateRangeCalendar from '@/src/components/DateRangeCalendar';

export interface DateRangePickerModalProps {
  visible: boolean;
  title?: string;
  value: [string, string] | null;
  onConfirm: (range: [string, string]) => void;
  onClear?: () => void;
  onClose: () => void;
}

function keyToDate(key: string): Date {
  return new Date(key + 'T00:00:00');
}

function dateToKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function DateRangePickerModalExpo(props: DateRangePickerModalProps) {
  const Component = require('@/components/DateRangePickerModal').default;
  return <Component {...props} />;
}

function DateRangePickerModalHarmony({
  visible,
  title,
  value,
  onConfirm,
  onClose,
}: DateRangePickerModalProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  const startDate = value?.[0] ? keyToDate(value[0]) : undefined;
  const endDate = value?.[1] ? keyToDate(value[1]) : undefined;
  const displayTitle = title ?? t('approval.filter.arriveDate');

  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.wrapper} onStartShouldSetResponder={() => true}>
          <DateRangeCalendar
            label={displayTitle}
            startDate={startDate}
            endDate={endDate}
            startLabel={t('common.start')}
            endLabel={t('common.end')}
            saveLabel={t('common.confirm')}
            onSelect={(s, e) => {
              const a = dateToKey(s);
              const b = dateToKey(e);
              onConfirm([a <= b ? a : b, a <= b ? b : a]);
            }}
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

export default function DateRangePickerModal(props: DateRangePickerModalProps) {
  if ((Platform.OS as string) === 'harmony') return <DateRangePickerModalHarmony {...props} />;
  return <DateRangePickerModalExpo {...props} />;
}
