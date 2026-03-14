import React from 'react';
import DateRangePickerModal from '@/src/platform/DateRangePickerModal';

type Props = {
  visible: boolean;
  title: string;
  value: [string, string] | null;
  onConfirm: (range: [string, string]) => void;
  onClear?: () => void;
  onClose: () => void;
};

export function ApprovalDateRangeFilterModal({
  visible,
  title,
  value,
  onConfirm,
  onClear,
  onClose,
}: Props) {
  return (
    <DateRangePickerModal
      visible={visible}
      title={title}
      value={value}
      onConfirm={onConfirm}
      onClear={onClear}
      onClose={onClose}
    />
  );
}
