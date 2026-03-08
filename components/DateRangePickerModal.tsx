/**
 * 日期范围选择弹窗：使用 react-native-paper-dates（主流组件库），支持范围选择、确定/关闭
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { DatePickerModal, registerTranslation, zh, ja } from 'react-native-paper-dates';

registerTranslation('zh', zh);
registerTranslation('ja', ja);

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
  title,
  value,
  onConfirm,
  onClose,
}: DateRangePickerModalProps) {
  const { t, i18n } = useTranslation();
  const startDate = value && value.length >= 1 ? keyToDate(value[0]) : undefined;
  const endDate = value && value.length >= 2 ? keyToDate(value[1]) : undefined;
  const displayTitle = title ?? t('approval.filter.arriveDate');

  const handleConfirm = ({ startDate: s, endDate: e }: { startDate?: Date; endDate?: Date }) => {
    const a = s ? dateToKey(s) : e ? dateToKey(e) : null;
    const b = e ? dateToKey(e) : s ? dateToKey(s) : null;
    if (a && b) {
      onConfirm([a <= b ? a : b, a <= b ? b : a]);
    }
    onClose();
  };

  const locale = i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : 'zh';

  return (
    <DatePickerModal
      locale={locale}
      mode="range"
      visible={visible}
      onDismiss={onClose}
      onConfirm={handleConfirm}
      startDate={startDate}
      endDate={endDate}
      label={displayTitle}
      startLabel={t('common.start')}
      endLabel={t('common.end')}
      saveLabel={t('common.confirm')}
      uppercase={false}
    />
  );
}
