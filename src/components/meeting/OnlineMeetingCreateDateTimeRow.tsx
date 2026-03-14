/**
 * 创建在线会议 — 日期时间选择行
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { onlineCreateStyles as s } from '@/src/features/meeting/onlineCreateStyles';

type Props = {
  dateStr: string;
  timeStr: string;
  onPressDate: () => void;
  onPressTime: () => void;
};

export function OnlineMeetingCreateDateTimeRow({
  dateStr,
  timeStr,
  onPressDate,
  onPressTime,
}: Props) {
  return (
    <View style={s.dateTimeRow}>
      <Pressable style={[s.pickerBtn, s.dateBtn]} onPress={onPressDate}>
        <IconIon name="calendar-outline" size={16} color={Theme.textSecondary} />
        <Text style={s.pickerBtnText}>{dateStr}</Text>
      </Pressable>
      <Pressable style={[s.pickerBtn, s.timeBtn]} onPress={onPressTime}>
        <IconIon name="time-outline" size={16} color={Theme.textSecondary} />
        <Text style={s.pickerBtnText}>{timeStr}</Text>
      </Pressable>
    </View>
  );
}
