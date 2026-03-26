import React from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  Animated,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconFA } from '@/src/platform/IconFA';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';
import { COLORS } from '@/src/features/attendance/attendanceConstants';
import { formatDate } from '@/src/features/attendance/attendanceUtils';
import { OutsideRecordCard } from './AttendanceCard';
import { MapCard } from './AttendanceMapCard';
import type { LocationInfo } from '@/src/services/attendance/location';

export type OutsideContentProps = {
  outsideRecords: any[];
  outsideCount: number;
  outsideRemark: string;
  setOutsideRemark: (v: string) => void;
  outsidePhotoUri: string | null;
  setOutsidePhotoUri: (v: string | null) => void;
  onShowPhotoSheet: () => void;
  checking: boolean;
  currentTime: string;
  scaleAnim: Animated.Value;
  pulseAnim: Animated.Value;
  location: LocationInfo | null;
  locating: boolean;
  locationDisplayName: string;
  locationAddress: string;
  locError: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onOutsideCheckIn: () => void;
  onRelocate: () => void;
};

export function OutsideContent({
  outsideRecords,
  outsideCount,
  outsideRemark,
  setOutsideRemark,
  outsidePhotoUri,
  setOutsidePhotoUri,
  onShowPhotoSheet,
  checking,
  currentTime,
  scaleAnim,
  pulseAnim,
  location,
  locating,
  locationDisplayName,
  locationAddress,
  refreshing,
  onRefresh,
  onOutsideCheckIn,
  locError,
  onRelocate,
}: OutsideContentProps) {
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
        inRange={null}
        nearestLocName=""
        nearestDist={null}
        locError={locError}
        onRelocate={onRelocate}
        t={t}
      />
      <View style={attendanceStyles.formCard}>
        <Pressable style={attendanceStyles.formRow} onPress={onShowPhotoSheet}>
          <Text style={attendanceStyles.formLabel}>{t('attendance.photoLabel')}</Text>
          <View style={attendanceStyles.formRight}>
            {outsidePhotoUri ? (
              <View style={attendanceStyles.photoThumbWrap}>
                <Image
                  source={{ uri: outsidePhotoUri }}
                  style={attendanceStyles.photoThumb}
                  resizeMode="cover"
                />
                <Pressable
                  style={attendanceStyles.photoDel}
                  onPress={(e) => {
                    e.stopPropagation();
                    setOutsidePhotoUri(null);
                  }}
                  hitSlop={8}
                >
                  <Text style={attendanceStyles.photoDelText}>×</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={attendanceStyles.formPlaceholder}>
                {t('attendance.photoPlaceholder')}
              </Text>
            )}
            <IconFA
              name="camera"
              size={16}
              color={COLORS.TEXT_HINT}
              style={{ marginLeft: 8 }}
            />
          </View>
        </Pressable>
        <View style={attendanceStyles.formDivider} />
        <View style={attendanceStyles.formRow}>
          <Text style={attendanceStyles.formLabel}>{t('attendance.remarkLabel')}</Text>
          <SafeTextInput
            style={attendanceStyles.remarkInput}
            placeholder={t('attendance.remarkPlaceholder')}
            autoFocus={false}
            placeholderTextColor={COLORS.TEXT_HINT}
            value={outsideRemark}
            onChangeText={setOutsideRemark}
            maxLength={200}
          />
        </View>
      </View>
      <View style={attendanceStyles.btnArea}>
        <Animated.View
          style={{
            transform: [{ scale: Animated.multiply(scaleAnim, pulseAnim) }],
          }}
        >
          <Pressable
            style={attendanceStyles.bigBtn}
            onPress={onOutsideCheckIn}
            disabled={checking}
          >
            <View style={attendanceStyles.bigBtnGlow}>
              <View style={attendanceStyles.bigBtnRing}>
                <View style={attendanceStyles.bigBtnOuter}>
                  {checking ? (
                    <ActivityIndicator size="large" color="#fff" />
                  ) : (
                    <>
                      <Text style={attendanceStyles.bigBtnLabel}>
                        {t('attendance.outsideNth', { n: outsideCount + 1 })}
                      </Text>
                      <Text style={attendanceStyles.bigBtnTime}>{currentTime}</Text>
                    </>
                  )}
                </View>
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </View>
      {outsideRecords.length > 0 && (
        <OutsideRecordCard t={t} records={outsideRecords} />
      )}
    </ScrollView>
  );
}
