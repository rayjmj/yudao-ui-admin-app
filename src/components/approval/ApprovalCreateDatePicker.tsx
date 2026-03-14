import React from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import DateTimePicker from '@react-native-community/datetimepicker';
import DatePickerSingleModal from '@/src/platform/DatePickerSingleModal';
import TimePickerModal from '@/src/platform/TimePickerModal';
import type { DatePickerState } from '@/src/hooks/approval/useApprovalCreate';

type Props = {
  datePicker: DatePickerState;
  values: Record<string, string | number>;
  onUpdate: (field: string, v: string | number) => void;
  onClose: () => void;
  onSetPending: (date: Date) => void;
  skipDateCloseRef: React.MutableRefObject<boolean>;
};

export function ApprovalCreateDatePicker({
  datePicker,
  values,
  onUpdate,
  onClose,
  onSetPending,
  skipDateCloseRef,
}: Props) {
  const { t } = useTranslation();

  if (!datePicker) return null;

  const isHarmony = (Platform.OS as string) === 'harmony';
  const useModalFlow = isHarmony || datePicker.mode === 'datetime';

  if (useModalFlow) {
    const isTimeStep = datePicker.mode === 'time' || (datePicker.mode === 'datetime' && datePicker.pendingDate);

    if (isTimeStep) {
      const v = datePicker.pendingDate
        ? `${datePicker.pendingDate.getHours()}:${datePicker.pendingDate.getMinutes()}`
        : String(values[datePicker.field] ?? '');
      const m = String(v).match(/(\d{1,2}):(\d{1,2})/);
      const timeValue = m ? { hours: parseInt(m[1], 10), minutes: parseInt(m[2], 10) } : { hours: new Date().getHours(), minutes: new Date().getMinutes() };

      return (
        <TimePickerModal
          visible
          title={t('common.selectTime')}
          value={timeValue}
          onConfirm={({ hours, minutes }) => {
            if (datePicker.mode === 'datetime' && datePicker.pendingDate) {
              const d = datePicker.pendingDate;
              const str = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
              onUpdate(datePicker.field, str);
            } else {
              onUpdate(datePicker.field, `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
            }
            onClose();
          }}
          onClose={onClose}
        />
      );
    }

    const dateValue = values[datePicker.field]
      ? new Date(String(values[datePicker.field]).replace(' ', 'T'))
      : new Date();

    return (
      <DatePickerSingleModal
        visible
        title={t('common.selectDateLabel')}
        value={dateValue}
        onConfirm={(d) => {
          if (datePicker.mode === 'datetime') {
            skipDateCloseRef.current = true;
            onSetPending(d);
          } else {
            onUpdate(datePicker.field, d.toISOString().slice(0, 10));
            onClose();
          }
        }}
        onClose={() => {
          if (skipDateCloseRef.current) {
            skipDateCloseRef.current = false;
            return;
          }
          onClose();
        }}
      />
    );
  }

  const v = values[datePicker.field];
  const s = v ? String(v) : '';
  const pickerValue =
    (datePicker.mode === 'datetime' && (s.includes(' ') || s.includes('T'))) || datePicker.mode === 'time'
      ? new Date(s.replace(' ', 'T'))
      : v
        ? new Date(String(v))
        : new Date();

  return (
    <DateTimePicker
      value={pickerValue}
      mode={datePicker.mode}
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      onChange={(_, d) => {
        if (d) {
          const str =
            datePicker.mode === 'time'
              ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
              : d.toISOString().slice(0, 10);
          onUpdate(datePicker.field, str);
        }
        onClose();
      }}
    />
  );
}
