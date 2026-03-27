import React from 'react';
import { Text, View } from 'react-native';
import type { AttendanceRecord } from '@/src/services/attendance/record';
import { STATUS_KEYS, STATUS_STYLE, TYPE_KEYS, COLORS } from '@/src/features/attendance/attendanceConstants';
import { timeHHMM, getOutsideRoundLabels } from '@/src/features/attendance/attendanceUtils';
import { isCoordString } from '@/src/features/attendance/attendanceUtils';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';

type TimelineRowProps = {
  t: (k: string, opts?: Record<string, string | number>) => string;
  label: string;
  time?: string;
  record?: AttendanceRecord;
  isLast?: boolean;
};

function TimelineRow({ t, label, time, record, isLast }: TimelineRowProps) {
  const hasRecord = !!record;
  const style = hasRecord && record ? STATUS_STYLE[record.status] : null;
  const statusLabel =
    hasRecord && record && STATUS_KEYS[record.status]
      ? t('attendance.' + STATUS_KEYS[record.status])
      : null;

  return (
    <View style={[attendanceStyles.tlRow, !isLast && attendanceStyles.tlRowBorder]}>
      <View style={attendanceStyles.tlLeft}>
        <View
          style={[
            attendanceStyles.tlDot,
            hasRecord ? attendanceStyles.tlDotDone : attendanceStyles.tlDotPending,
          ]}
        />
        {!isLast && <View style={attendanceStyles.tlLine} />}
      </View>
      <View style={attendanceStyles.tlContent}>
        <View style={attendanceStyles.tlMain}>
          <Text style={attendanceStyles.tlLabel}>{label}</Text>
          {hasRecord ? (
            <Text style={attendanceStyles.tlTime}>{timeHHMM(record!.checkTime)}</Text>
          ) : (
            <Text style={attendanceStyles.tlSchedule}>{time || '--:--'}</Text>
          )}
          {style && statusLabel && (
            <View style={[attendanceStyles.tlBadge, { backgroundColor: style.bg }]}>
              <Text style={[attendanceStyles.tlBadgeText, { color: style.color }]}>
                {statusLabel}
              </Text>
            </View>
          )}
        </View>
        {!hasRecord && (
          <Text style={attendanceStyles.tlPending}>{t('attendance.notChecked')}</Text>
        )}
        {hasRecord && record?.address && !isCoordString(record.address) && (
          <Text style={attendanceStyles.tlAddr} numberOfLines={1}>
            {record.address}
          </Text>
        )}
      </View>
    </View>
  );
}

type WorkRecordCardProps = {
  t: (k: string, opts?: Record<string, string | number>) => string;
  checkInLabel: string;
  checkOutLabel: string;
  checkInTime?: string;
  checkOutTime?: string;
  checkInRec?: AttendanceRecord;
  checkOutRec?: AttendanceRecord;
};

export function WorkRecordCard({
  t,
  checkInLabel,
  checkOutLabel,
  checkInTime,
  checkOutTime,
  checkInRec,
  checkOutRec,
}: WorkRecordCardProps) {
  return (
    <View style={attendanceStyles.recordCard}>
      <Text style={attendanceStyles.recordTitle}>{t('attendance.todayRecord')}</Text>
      <TimelineRow
        t={t}
        label={checkInLabel}
        time={checkInTime}
        record={checkInRec}
      />
      <TimelineRow
        t={t}
        label={checkOutLabel}
        time={checkOutTime}
        record={checkOutRec}
        isLast
      />
    </View>
  );
}

type OutsideRecordCardProps = {
  t: (k: string, opts?: Record<string, string | number>) => string;
  records: AttendanceRecord[];
};

export function OutsideRecordCard({ t, records }: OutsideRecordCardProps) {
  const roundLabels = getOutsideRoundLabels(records);
  return (
    <View style={attendanceStyles.recordCard}>
      <Text style={attendanceStyles.recordTitle}>{t('attendance.outsideRecord')}</Text>
      {records.map((r, i) => (
        <View
          key={i}
          style={[
            attendanceStyles.outsideRow,
            i < records.length - 1 && attendanceStyles.outsideRowBorder,
          ]}
        >
          <View
            style={[
              attendanceStyles.outsideDot,
              { backgroundColor: r.type === 3 ? COLORS.BLUE : COLORS.GREEN },
            ]}
          />
          <View style={attendanceStyles.outsideContent}>
            <View style={attendanceStyles.outsideTop}>
              <Text style={attendanceStyles.outsideType}>
                {t('attendance.outsideNthPrefix', { n: roundLabels[i] })}{' '}
                {t('attendance.' + (TYPE_KEYS[r.type] ?? 'typeGoOut'))}
              </Text>
              <Text style={attendanceStyles.outsideTime}>{timeHHMM(r.checkTime)}</Text>
            </View>
            {r.address && !isCoordString(r.address) && (
              <Text style={attendanceStyles.outsideAddr} numberOfLines={1}>
                {r.address}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
