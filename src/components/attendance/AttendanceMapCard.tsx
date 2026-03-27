import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { StaticTileMap } from '@/src/components/attendance/StaticTileMap';
import { IconFA } from '@/src/platform/IconFA';
import {
  attendanceStyles,
  SCREEN_WIDTH,
} from '@/src/features/attendance/attendanceStyles';
import { COLORS } from '@/src/features/attendance/attendanceConstants';
import type { LocationInfo } from '@/src/services/attendance/location';

export type MapCardProps = {
  location: LocationInfo | null;
  locating: boolean;
  locationDisplayName: string;
  locationAddress: string;
  inRange: boolean | null;
  nearestLocName: string;
  nearestDist: number | null;
  locError: boolean;
  onRelocate: () => void;
  t: (k: string, opts?: Record<string, string | number>) => string;
};

export function MapCard({
  location,
  locating,
  locationDisplayName,
  locationAddress,
  inRange,
  nearestLocName,
  nearestDist,
  locError,
  onRelocate,
  t,
}: MapCardProps) {
  return (
    <View style={attendanceStyles.mapCard}>
      <View style={attendanceStyles.mapContainer}>
        {location ? (
          <StaticTileMap
            latitude={location.latitude}
            longitude={location.longitude}
            zoom={16}
            width={SCREEN_WIDTH - 32}
            height={160}
          />
        ) : (
          <View style={attendanceStyles.mapFallback}>
            <ActivityIndicator size="small" color={COLORS.BLUE} />
            <Text style={attendanceStyles.mapFallbackText}>{t('attendance.locating')}</Text>
          </View>
        )}
        <Pressable style={attendanceStyles.relocateBtn} onPress={onRelocate} hitSlop={8}>
          {locating ? (
            <ActivityIndicator size="small" color={COLORS.BLUE} />
          ) : (
            <IconFA name="crosshairs" size={16} color={COLORS.BLUE} />
          )}
        </Pressable>
      </View>
      <View style={attendanceStyles.locationBar}>
        <View style={attendanceStyles.locationIconWrap}>
          {locating ? (
            <ActivityIndicator size="small" color={COLORS.BLUE} />
          ) : (
            <IconFA name="map-marker" size={14} color={COLORS.BLUE} />
          )}
        </View>
        <View style={attendanceStyles.locationTextWrap}>
          <Text
            style={[
              attendanceStyles.locationName,
              locating && attendanceStyles.locationNameLocating,
            ]}
            numberOfLines={1}
          >
            {locating ? t('attendance.relocate') : locationDisplayName || t('attendance.unknownLocation')}
          </Text>
          {!locating && !!locationAddress && (
            <Text style={attendanceStyles.locationAddr} numberOfLines={1}>
              {locationAddress}
            </Text>
          )}
        </View>
      </View>
      {!locating && inRange !== null && (
        <View
          style={[
            attendanceStyles.rangeBar,
            inRange ? attendanceStyles.rangeBarIn : attendanceStyles.rangeBarOut,
          ]}
        >
          <View
            style={[
              attendanceStyles.rangeDot,
              inRange ? attendanceStyles.rangeDotIn : attendanceStyles.rangeDotOut,
            ]}
          />
          <Text
            style={[
              attendanceStyles.rangeText,
              inRange ? attendanceStyles.rangeTextIn : attendanceStyles.rangeTextOut,
            ]}
          >
            {inRange
              ? t('attendance.inRange', { name: nearestLocName })
              : t('attendance.outOfRange') +
                (nearestDist !== null
                  ? `，${t('attendance.outOfRangeDist', {
                      name: nearestLocName,
                      dist:
                        nearestDist < 1000
                          ? nearestDist + 'm'
                          : (nearestDist / 1000).toFixed(1) + 'km',
                    })}`
                  : '')}
          </Text>
        </View>
      )}
      {!locating && locError && !__DEV__ && (
        <Pressable
          style={[attendanceStyles.rangeBar, attendanceStyles.rangeBarOut]}
          onPress={onRelocate}
        >
          <View style={[attendanceStyles.rangeDot, attendanceStyles.rangeDotOut]} />
          <Text style={[attendanceStyles.rangeText, attendanceStyles.rangeTextOut]}>
            {t('attendance.clickRetry')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
