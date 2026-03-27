import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import type { AttendanceDailyItem } from '@/src/services/attendance/daily';
import { formatTimeHm, checkInStatusText, checkOutStatusText } from '@/src/features/attendance/statsUtils';
import { statsStyles } from '@/src/features/attendance/statsStyles';

type Props = {
  item: AttendanceDailyItem | null;
  t: (k: string, opts?: Record<string, string | number>) => string;
};

export function StatsDayContent({ item, t }: Props) {
  const workHoursNum = Number(item?.workHours ?? 0);
  const workHours = workHoursNum > 0 ? workHoursNum.toFixed(1) : '-';
  const checkInTime = item?.checkInTime ? formatTimeHm(item.checkInTime) : '';
  const checkOutTime = item?.checkOutTime ? formatTimeHm(item.checkOutTime) : '';
  const notCheckedStr = t('attendance.notChecked');
  const inStatus = item ? checkInStatusText(item.checkInStatus, !!item.checkInTime, t) : notCheckedStr;
  const outStatus = item ? checkOutStatusText(item.checkOutStatus, !!item.checkOutTime, t) : notCheckedStr;
  const inAbnormal = inStatus === notCheckedStr || item?.checkInStatus === 1 || item?.checkInStatus === 3;
  const outAbnormal = outStatus === notCheckedStr || item?.checkOutStatus === 2 || item?.checkOutStatus === 3;

  return (
    <ScrollView style={statsStyles.scroll} contentContainerStyle={statsStyles.scrollContent}>
      <View style={statsStyles.card}>
        <View style={statsStyles.cardHead}>
          <Text style={statsStyles.cardTitle}>
            {workHours === '-' ? t('attendance.workTitleNoHours') : t('attendance.workTitle', { h: workHours })}
          </Text>
        </View>
        <Text style={statsStyles.ruleHint}>{t('attendance.ruleHint')}</Text>
        <View style={statsStyles.timeline}>
          <View style={statsStyles.timelineLeftCol}>
            <View style={statsStyles.timelineDot} />
            <View style={statsStyles.timelineLine} />
            <View style={statsStyles.timelineDot} />
          </View>
          <View style={statsStyles.timelineRightCol}>
            <View style={statsStyles.timelineBlock}>
              <Text style={statsStyles.timelineTime}>
                {checkInTime || '-'} {t('attendance.checkIn')}
              </Text>
              <Text style={[statsStyles.timelineStatus, inAbnormal && statsStyles.timelineStatusRed]}>{inStatus}</Text>
            </View>
            <View style={statsStyles.timelineBlock}>
              <Text style={statsStyles.timelineTime}>
                {checkOutTime || '-'} {t('attendance.checkOut')}
              </Text>
              <Text style={[statsStyles.timelineStatus, outAbnormal && statsStyles.timelineStatusRed]}>{outStatus}</Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
