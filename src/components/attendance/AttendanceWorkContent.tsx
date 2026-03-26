import React from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';
import { COLORS } from '@/src/features/attendance/attendanceConstants';
import { formatDate } from '@/src/features/attendance/attendanceUtils';
import { WorkRecordCard } from './AttendanceCard';
import { MapCard } from './AttendanceMapCard';
import type { AttendanceShift } from '@/src/services/attendance/record';
import type { LocationInfo } from '@/src/services/attendance/location';

export type WorkContentProps = {
  shift: AttendanceShift | null | undefined;
  checkInRec: any;
  checkOutRec: any;
  isDone: boolean;
  checking: boolean;
  actionLabel: string;
  hintText: string;
  currentTime: string;
  scaleAnim: Animated.Value;
  pulseAnim: Animated.Value;
  location: LocationInfo | null;
  locating: boolean;
  locationDisplayName: string;
  locationAddress: string;
  inRange: boolean | null;
  nearestLocName: string;
  nearestDist: number | null;
  locError: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onWorkCheckIn: () => void;
  onRelocate: () => void;
};

export function WorkContent({
  shift,
  checkInRec,
  checkOutRec,
  isDone,
  checking,
  actionLabel,
  hintText,
  currentTime,
  scaleAnim,
  pulseAnim,
  location,
  locating,
  locationDisplayName,
  locationAddress,
  inRange,
  nearestLocName,
  nearestDist,
  locError,
  refreshing,
  onRefresh,
  onWorkCheckIn,
  onRelocate,
}: WorkContentProps) {
  const { t } = useTranslation();
  return (
    <ScrollView
      style={attendanceStyles.body}
      contentContainerStyle={attendanceStyles.bodyContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={attendanceStyles.dateText}>
        {formatDate((key, opts) => t(key as any, opts))}
      </Text>
      <MapCard
        location={location}
        locating={locating}
        locationDisplayName={locationDisplayName}
        locationAddress={locationAddress}
        inRange={inRange}
        nearestLocName={nearestLocName}
        nearestDist={nearestDist}
        locError={locError}
        onRelocate={onRelocate}
        t={t}
      />
      <View style={attendanceStyles.btnArea}>
        <Animated.View
          style={{
            transform: [
              {
                scale: Animated.multiply(scaleAnim, isDone ? 1 : pulseAnim),
              },
            ],
          }}
        >
          <Pressable
            style={attendanceStyles.bigBtn}
            onPress={onWorkCheckIn}
            disabled={isDone || checking}
          >
            <View style={[attendanceStyles.bigBtnGlow, isDone && attendanceStyles.bigBtnGlowDone]}>
              <View style={[attendanceStyles.bigBtnRing, isDone && attendanceStyles.bigBtnRingDone]}>
                <View style={[attendanceStyles.bigBtnOuter, isDone && attendanceStyles.bigBtnOuterDone]}>
                  {checking ? (
                    <ActivityIndicator size="large" color="#fff" />
                  ) : (
                    <>
                      <Text style={attendanceStyles.bigBtnLabel}>{actionLabel}</Text>
                      <Text style={attendanceStyles.bigBtnTime}>{currentTime}</Text>
                      {!!hintText && (
                        <Text style={attendanceStyles.bigBtnHint}>{hintText}</Text>
                      )}
                    </>
                  )}
                </View>
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </View>
      <WorkRecordCard
        t={t}
        checkInLabel={t('attendance.checkIn')}
        checkOutLabel={t('attendance.checkOut')}
        checkInTime={shift?.checkInTime}
        checkOutTime={shift?.checkOutTime}
        checkInRec={checkInRec}
        checkOutRec={checkOutRec}
      />
      {shift && (
        <View style={attendanceStyles.shiftCard}>
          <IconFA name="clock-o" size={14} color={COLORS.TEXT_HINT} />
          <Text style={attendanceStyles.shiftText}>
            {shift.name ? `${shift.name}：` : ''}
            {shift.checkInTime ?? '--:--'} - {shift.checkOutTime ?? '--:--'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}
