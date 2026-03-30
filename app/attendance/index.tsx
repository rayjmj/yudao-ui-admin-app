/**
 * 打卡首页 —— 企业微信风格
 *
 * 顶部 Tab 切换：上下班打卡 | 外出打卡
 * 上下班：地图区（含打卡范围圆圈）+ 地点名称 + 范围提示 + 大圆按钮 + 班次信息 + 今日记录
 * 外出：地图 + 地点 + 备注 + 拍照 + 大圆按钮 + 外出记录
 */
import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { useAttendanceFilter, useAttendanceList } from '@/src/hooks/attendance';
import {
  AttendanceFilterBar,
  WorkContent,
  OutsideContent,
  PhotoSheet,
} from '@/src/components/attendance';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';
import { COLORS } from '@/src/features/attendance/attendanceConstants';

function Header({
  onBack,
  title,
}: {
  onBack?: () => void;
  title: string;
}) {
  return (
    <View style={attendanceStyles.header}>
      <Pressable onPress={onBack} style={attendanceStyles.headerBack} hitSlop={12}>
        <IconFA name="chevron-left" size={18} color={COLORS.TEXT_PRIMARY} />
      </Pressable>
      <Text style={attendanceStyles.headerTitle}>{title}</Text>
      <View style={attendanceStyles.headerRight} />
    </View>
  );
}

export default function CheckInScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { topTab, setTopTab } = useAttendanceFilter();
  const list = useAttendanceList();

  if (list.loading) {
    return (
      <View style={[attendanceStyles.page, { paddingTop: insets.top }]}>
        <View style={attendanceStyles.centered}>
          <ActivityIndicator size="large" color={COLORS.BLUE} />
          <Text style={attendanceStyles.loadingText}>{t('attendance.loading')}</Text>
        </View>
      </View>
    );
  }

  if (list.error) {
    return (
      <View style={[attendanceStyles.page, { paddingTop: insets.top }]}>
        <Header onBack={() => router.back()} title={t('attendance.headerCheckIn')} />
        <AttendanceFilterBar
          topTab={topTab}
          setTopTab={setTopTab}
          tabWorkLabel={t('attendance.tabWork')}
          tabOutsideLabel={t('attendance.tabOutside')}
        />
        <View style={attendanceStyles.centered}>
          <IconFA name="exclamation-circle" size={48} color={COLORS.TEXT_HINT} />
          <Text style={attendanceStyles.errorText}>{list.error}</Text>
          <Pressable style={attendanceStyles.retryBtn} onPress={list.retryLoad}>
            <Text style={attendanceStyles.retryBtnText}>{t('attendance.reload')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={attendanceStyles.page}>
      <View style={[attendanceStyles.safeTop, { height: insets.top }]} />
      <Header onBack={() => router.back()} title={t('attendance.headerCheckIn')} />
      <AttendanceFilterBar
        topTab={topTab}
        setTopTab={setTopTab}
        tabWorkLabel={t('attendance.tabWork')}
        tabOutsideLabel={t('attendance.tabOutside')}
      />

      <View style={topTab === 'work' ? styles.tabVisible : styles.tabHidden}>
        <WorkContent
          shift={list.shift}
          checkInRec={list.checkInRec}
          checkOutRec={list.checkOutRec}
          isDone={list.isDone}
          checking={list.checking}
          actionLabel={list.actionLabel}
          hintText={list.hintText}
          currentTime={list.currentTime}
          scaleAnim={list.scaleAnim}
          pulseAnim={list.pulseAnim}
          location={list.location}
          locating={list.locating}
          locationDisplayName={list.locationDisplayName}
          locationAddress={list.locationAddress}
          inRange={list.inRange}
          nearestLocName={list.nearestLocName}
          nearestDist={list.nearestDist}
          locError={list.locError}
          refreshing={list.refreshing}
          onRefresh={list.onRefresh}
          onWorkCheckIn={list.handleWorkCheckIn}
          onRelocate={list.refreshLocation}
        />
      </View>
      <View style={topTab === 'outside' ? styles.tabVisible : styles.tabHidden}>
        <OutsideContent
          outsideRecords={list.outsideRecords}
          outsideCount={list.outsideCount}
          outsideRemark={list.outsideRemark}
          setOutsideRemark={list.setOutsideRemark}
          outsidePhotoUri={list.outsidePhotoUri}
          setOutsidePhotoUri={list.setOutsidePhotoUri}
          onShowPhotoSheet={() => { list.setPhotoTarget('outside'); list.setShowPhotoSheet(true); }}
          checking={list.checking}
          currentTime={list.currentTime}
          scaleAnim={list.scaleAnim}
          pulseAnim={list.pulseAnim}
          location={list.location}
          locating={list.locating}
          locationDisplayName={list.locationDisplayName}
          locationAddress={list.locationAddress}
          locError={list.locError}
          refreshing={list.refreshing}
          onRefresh={list.onRefresh}
          onOutsideCheckIn={list.handleOutsideCheckIn}
          onRelocate={list.refreshLocation}
        />
      </View>

      <PhotoSheet
        visible={list.showPhotoSheet}
        onClose={() => list.setShowPhotoSheet(false)}
        onTakePhoto={list.handleLaunchCamera}
        onPickFromAlbum={list.handleLaunchImageLibrary}
        onCancel={() => list.setShowPhotoSheet(false)}
        t={t}
        insetsBottom={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabVisible: { flex: 1 },
  tabHidden: { flex: 0, height: 0, overflow: 'hidden' },
});
