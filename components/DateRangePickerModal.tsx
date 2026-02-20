/**
 * 日期范围选择弹窗：使用 react-native-paper-dates（主流组件库），支持范围选择、确定/关闭
 */
import React from 'react';
import { DatePickerModal, registerTranslation, zh } from 'react-native-paper-dates';

registerTranslation('zh', zh);

function keyToDate(key: string): Date {
  return new Date(key + 'T00:00:00');
}

/** 按本地日期生成 YYYY-MM-DD */
function dateToKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface DateRangePickerModalProps {
  visible: boolean;
  title?: string;
  /** 当前值 [start, end] YYYY-MM-DD，null 表示未选 */
  value: [string, string] | null;
  onConfirm: (range: [string, string]) => void;
  onClear?: () => void;
  onClose: () => void;
}

export default function DateRangePickerModal({
  visible,
  title = '到达日期',
  value,
  onConfirm,
  onClose,
}: DateRangePickerModalProps) {
  const startDate = value && value.length >= 1 ? keyToDate(value[0]) : undefined;
  const endDate = value && value.length >= 2 ? keyToDate(value[1]) : undefined;

  const handleConfirm = ({ startDate: s, endDate: e }: { startDate?: Date; endDate?: Date }) => {
    if (s && e) {
      const a = dateToKey(s);
      const b = dateToKey(e);
      onConfirm([a <= b ? a : b, a <= b ? b : a]);
    }
    onClose();
  };

  return (
    <DatePickerModal
      locale="zh"
      mode="range"
      visible={visible}
      onDismiss={onClose}
      onConfirm={handleConfirm}
      startDate={startDate}
      endDate={endDate}
      label={title}
      startLabel="开始"
      endLabel="结束"
      saveLabel="确定"
      uppercase={false}
    />
  );
}
