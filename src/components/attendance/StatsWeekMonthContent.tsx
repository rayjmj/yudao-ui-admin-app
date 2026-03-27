import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import type { StatsAggregate } from '@/src/features/attendance/statsUtils';
import { statsStyles } from '@/src/features/attendance/statsStyles';

type Props = {
  stats: StatsAggregate;
  t: (k: string, opts?: Record<string, string | number>) => string;
};

export function StatsWeekMonthContent({ stats, t }: Props) {
  return (
    <ScrollView style={statsStyles.scroll} contentContainerStyle={statsStyles.scrollContent}>
      <View style={statsStyles.card}>
        <View style={statsStyles.cardHead}>
          <Text style={statsStyles.cardTitle}>{t('attendance.workTitleNoHours')}</Text>
        </View>
        <View style={statsStyles.ringWrap}>
          <View style={statsStyles.ringLegend}>
            <View style={[statsStyles.ringDot, { backgroundColor: '#07c160' }]} />
            <Text style={statsStyles.ringLabel}>{t('attendance.normalDays', { n: stats.normalDays })}</Text>
          </View>
          <View style={statsStyles.ringLegend}>
            <View style={[statsStyles.ringDot, { backgroundColor: '#ee0a24' }]} />
            <Text style={statsStyles.ringLabel}>{t('attendance.abnormalDays', { n: stats.abnormalDays })}</Text>
          </View>
        </View>
        <View style={statsStyles.rowLabels}>
          <Text style={statsStyles.rowItem}>{t('attendance.lateCount')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.earlyCount')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.absentCount')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.absentWorkCount')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.otherAbnormalCount')}</Text>
        </View>
        <View style={statsStyles.rowValues}>
          <Text style={statsStyles.rowVal}>{stats.lateTimes}</Text>
          <Text style={statsStyles.rowVal}>{stats.earlyTimes}</Text>
          <Text style={statsStyles.rowVal}>{stats.absentTimes}</Text>
          <Text style={statsStyles.rowVal}>0</Text>
          <Text style={statsStyles.rowVal}>0</Text>
        </View>
      </View>
      <View style={statsStyles.card}>
        <View style={statsStyles.cardHead}>
          <Text style={statsStyles.cardTitle}>{t('attendance.leaveCount')}</Text>
        </View>
        <View style={statsStyles.rowLabels}>
          <Text style={statsStyles.rowItem}>{t('attendance.leaveItem')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.correctionItem')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.outsideItem')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.tripItem')}</Text>
          <Text style={statsStyles.rowItem}>{t('attendance.statusOutside')}</Text>
        </View>
        <View style={statsStyles.rowValues}>
          <Text style={statsStyles.rowVal}>{stats.leaveDays}</Text>
          <Text style={statsStyles.rowVal}>-</Text>
          <Text style={statsStyles.rowVal}>-</Text>
          <Text style={statsStyles.rowVal}>{stats.tripDays}</Text>
          <Text style={statsStyles.rowVal}>-</Text>
        </View>
      </View>
      <View style={statsStyles.card}>
        <View style={statsStyles.cardHead}>
          <Text style={statsStyles.cardTitle}>{t('attendance.overtimeMinutes')}</Text>
        </View>
        <Text style={statsStyles.singleVal}>{stats.overtimeMinutes}</Text>
      </View>
      <View style={statsStyles.card}>
        <View style={statsStyles.cardHead}>
          <Text style={statsStyles.cardTitle}>{t('attendance.outsideCount')}</Text>
        </View>
        <Text style={statsStyles.singleVal}>{stats.outsideCount}</Text>
      </View>
    </ScrollView>
  );
}
