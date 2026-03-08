/**
 * 打卡首页 —— 企业微信风格
 *
 * 顶部 Tab 切换：上下班打卡 | 外出打卡
 * 上下班：地图区（含打卡范围圆圈）+ 地点名称 + 范围提示 + 大圆按钮 + 班次信息 + 今日记录
 * 外出：地图 + 地点 + 备注 + 拍照 + 大圆按钮 + 外出记录
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet,
  ActivityIndicator, Alert, Animated, RefreshControl, Dimensions, Platform, Image, Modal,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { StaticTileMap } from '@/src/components/attendance/StaticTileMap';
import {
  getAttendanceToday, checkIn,
  type TodayAttendanceVO, type CheckInParams, type AttendanceRecord,
} from '@/src/services/attendance/record';
import { uploadInfraFile } from '@/src/services/infra/file';
import {
  getCurrentLocation, getCurrentWifi, getDeviceId, haversineDistance,
  type LocationInfo,
} from '@/src/services/attendance/location';
import { Theme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import * as ImagePicker from 'expo-image-picker';

// ─── 常量 ────────────────────────────────────────────────────────

const { width: SCREEN_W } = Dimensions.get('window');
const BG = '#F5F6F8';
const WHITE = '#FFFFFF';
const TEXT_PRIMARY = '#1D2129';
const TEXT_SECONDARY = '#4E5969';
const TEXT_HINT = '#86909C';
const BORDER = '#E5E6EB';
const BLUE = '#1E6FFF';
const BLUE_LIGHT = '#E8F0FF';
const GREEN = '#00B42A';
const GREEN_LIGHT = '#E8FFEA';
const RED = '#F53F3F';
const RED_LIGHT = '#FFECE8';
const ORANGE = '#FF7D00';

const STATUS_KEYS: Record<number, string> = {
  0: 'statusNormal', 1: 'statusLate', 2: 'statusEarly', 3: 'statusAbsent', 4: 'statusCorrection', 5: 'statusOutside',
};
const STATUS_STYLE: Record<number, { color: string; bg: string }> = {
  0: { color: GREEN, bg: GREEN_LIGHT },
  1: { color: RED, bg: RED_LIGHT },
  2: { color: ORANGE, bg: '#FFF7E8' },
  3: { color: RED, bg: RED_LIGHT },
  4: { color: '#576B95', bg: '#EEF1F6' },
  5: { color: '#576B95', bg: '#EEF1F6' },
};
const TYPE_KEYS: Record<number, string> = { 1: 'typeCheckIn', 2: 'typeCheckOut', 3: 'typeGoOut', 4: 'typeGoBack' };

// ─── 工具函数 ────────────────────────────────────────────────────

function getOutsideRoundLabels(outs: AttendanceRecord[]): number[] {
  const labels: number[] = [];
  let round = 0;
  for (const r of outs) {
    if (r.type === 3) round += 1;
    labels.push(round);
  }
  return labels;
}

function timeHHMM(s?: string): string {
  if (!s) return '--:--';
  const d = new Date(s);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function nowHHMMSS(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}:${String(n.getSeconds()).padStart(2, '0')}`;
}

function nowHHMM(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
}

function isCoordString(s: string): boolean {
  return /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test((s || '').trim());
}

function formatDate(getText: (key: string, opts?: Record<string, number | string>) => string): string {
  const now = new Date();
  const weekDays = getText('attendance.weekDays').split(',');
  const weekDay = weekDays[now.getDay()] ?? '';
  return getText('attendance.dateFormat', {
    m: now.getMonth() + 1,
    d: now.getDate(),
    w: weekDay,
  });
}

// ─── 主组件 ──────────────────────────────────────────────────────

export default function CheckInScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  const [topTab, setTopTab] = useState<'work' | 'outside'>('work');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [todayData, setTodayData] = useState<TodayAttendanceVO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(nowHHMMSS());
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [locating, setLocating] = useState(true);
  const [locError, setLocError] = useState(false);
  const [inRange, setInRange] = useState<boolean | null>(null);
  const [nearestLocName, setNearestLocName] = useState<string>('');
  const [nearestDist, setNearestDist] = useState<number | null>(null);
  const [outsideRemark, setOutsideRemark] = useState('');
  const [outsidePhotoUri, setOutsidePhotoUri] = useState<string | null>(null);
  const [showPhotoSheet, setShowPhotoSheet] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation for the check-in button
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  // ── 加载今日数据 ──
  const loadToday = useCallback(async () => {
    setError(null);
    try {
      const data = await getAttendanceToday();
      setTodayData(data);
    } catch (e: any) {
      setError(e?.message ?? t('attendance.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadToday(); }, [loadToday]);

  // ── 获取定位 ──
  const refreshLocation = useCallback(async () => {
    setLocating(true);
    setLocError(false);
    try {
      const loc = await getCurrentLocation();
      if (loc) {
        setLocation(loc);
        setLocError(false);
      } else {
        setLocError(true);
      }
    } catch {
      setLocError(true);
    }
    setLocating(false);
  }, []);

  useEffect(() => { refreshLocation(); }, [refreshLocation]);

  // ── 判断范围 ──
  useEffect(() => {
    if (!location || !todayData?.locations?.length) {
      setInRange(null);
      setNearestDist(null);
      return;
    }
    let minDist = Infinity;
    let minName = '';
    let found = false;
    for (const loc of todayData.locations) {
      const dist = haversineDistance(location.latitude, location.longitude, loc.latitude, loc.longitude);
      if (dist < minDist) {
        minDist = dist;
        minName = loc.name;
      }
      if (dist <= loc.radius) found = true;
    }
    setInRange(found);
    setNearestLocName(minName);
    setNearestDist(Math.round(minDist));
  }, [location, todayData]);

  // ── 时钟（每秒） ──
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(nowHHMMSS()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── 下拉刷新 ──
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadToday(), refreshLocation()]);
    setRefreshing(false);
  }, [loadToday, refreshLocation]);

  // ── 按钮动画 ──
  const animateBtn = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  // ── 上下班打卡 ──
  const handleWorkCheckIn = useCallback(async () => {
    if (!todayData || todayData.nextAction === 'done') return;
    if (!location) { Alert.alert(t('settings.tip'), locError ? t('attendance.locateFailed') : t('attendance.locatingWait')); return; }
    animateBtn();
    const type = todayData.nextAction === 'check_in' ? 1 : 2;
    const wifi = await getCurrentWifi();
    const params: CheckInParams = {
      type, latitude: location.latitude, longitude: location.longitude,
      address: location.address, wifiName: wifi?.ssid, wifiMac: wifi?.bssid,
      deviceId: getDeviceId(),
    };
    setChecking(true);
    try {
      const res = await checkIn(params);
      Alert.alert(t('attendance.checkInSuccess'), res.message || t('attendance.checkInSuccess'));
      await loadToday();
    } catch (e: any) {
      Alert.alert(t('attendance.checkInFailed'), e?.message ?? t('common.retry'));
    } finally {
      setChecking(false);
    }
  }, [todayData, location, locError, loadToday]);

  // ── 外出打卡 ──
  const handleOutsideCheckIn = useCallback(async () => {
    if (!location) { Alert.alert(t('settings.tip'), locError ? t('attendance.locateFailed') : t('attendance.locatingWait')); return; }
    animateBtn();
    const wifi = await getCurrentWifi();
    let photoUrl: string | undefined;
    if (outsidePhotoUri) {
      try {
        photoUrl = await uploadInfraFile({ uri: outsidePhotoUri, fileName: `attendance_${Date.now()}.jpg` });
      } catch { photoUrl = undefined; }
    }
    const params: CheckInParams = {
      type: 3, latitude: location.latitude, longitude: location.longitude,
      address: location.address, wifiName: wifi?.ssid, wifiMac: wifi?.bssid,
      deviceId: getDeviceId(), remark: outsideRemark || undefined, photoUrl,
    };
    setChecking(true);
    try {
      const res = await checkIn(params);
      Alert.alert(t('attendance.checkInSuccess'), res.message || t('attendance.outsideSuccess'));
      setOutsideRemark('');
      setOutsidePhotoUri(null);
      await loadToday();
    } catch (e: any) {
      Alert.alert(t('attendance.checkInFailed'), e?.message ?? t('common.retry'));
    } finally {
      setChecking(false);
    }
  }, [location, locError, outsideRemark, outsidePhotoUri, loadToday]);

  // ── 拍照 ──
  const handleLaunchCamera = useCallback(async () => {
    setShowPhotoSheet(false);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') { Alert.alert(t('settings.tip'), t('attendance.needCamera')); return; }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
      if (result.canceled || !result.assets?.[0]) return;
      setOutsidePhotoUri(result.assets[0].uri);
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('simulator') || msg.includes('not available')) {
        Alert.alert(t('settings.tip'), t('attendance.simulatorNoCamera'));
      } else {
        Alert.alert(t('settings.tip'), msg || t('attendance.photoFailed'));
      }
    }
  }, []);

  const handleLaunchImageLibrary = useCallback(async () => {
    setShowPhotoSheet(false);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { Alert.alert(t('settings.tip'), t('attendance.needAlbum')); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
      if (result.canceled || !result.assets?.[0]) return;
      setOutsidePhotoUri(result.assets[0].uri);
    } catch (e: any) {
      if (__DEV__) console.log('[ImagePicker] launchImageLibrary error:', e?.message);
      Alert.alert(t('settings.tip'), t('attendance.albumFailed'));
    }
  }, []);

  // ── 派生数据 ──
  const shift = todayData?.shift;
  const records = todayData?.records ?? [];
  const nextAction = todayData?.nextAction ?? 'done';
  const isDone = nextAction === 'done';
  const checkInRec = records.find(r => r.type === 1);
  const checkOutRec = records.find(r => r.type === 2);
  const outsideRecords = records.filter(r => r.type === 3 || r.type === 4);
  const outsideCount = records.filter(r => r.type === 3).length;

  const actionLabel = nextAction === 'check_in' ? t('attendance.actionCheckIn') : nextAction === 'check_out' ? t('attendance.actionCheckOut') : t('attendance.actionDone');
  const hintText = nextAction === 'check_in' && shift?.checkInTime
    ? t('attendance.beforeCheckIn', { time: shift.checkInTime })
    : nextAction === 'check_out' && shift?.checkOutTime
      ? t('attendance.afterCheckOut', { time: shift.checkOutTime })
      : '';

  const locationDisplayName = !location
    ? (locError ? t('attendance.locateFailedShort') : t('attendance.gettingLocation'))
    : location.poiName || (isCoordString(location.address) ? '' : location.address);

  const locationAddress = !location
    ? ''
    : isCoordString(location.address) ? '' : (location.poiName ? location.address : '');

  const mapRegion = location
    ? { latitude: location.latitude, longitude: location.longitude, latitudeDelta: 0.005, longitudeDelta: 0.005 }
    : { latitude: 39.9, longitude: 116.4, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  // ── Loading ──
  if (loading) {
    return (
      <View style={[s.page, { paddingTop: insets.top }]}>
        <View style={s.centered}>
          <ActivityIndicator size="large" color={BLUE} />
          <Text style={s.loadingText}>{t('attendance.loading')}</Text>
        </View>
      </View>
    );
  }

  // ── Error ──
  if (error) {
    return (
      <View style={[s.page, { paddingTop: insets.top }]}>
        <Header onBack={() => router.back()} title={t('attendance.headerCheckIn')} />
        <TabBar topTab={topTab} setTopTab={setTopTab} tabWorkLabel={t('attendance.tabWork')} tabOutsideLabel={t('attendance.tabOutside')} />
        <View style={s.centered}>
          <IconFA name="exclamation-circle" size={48} color={TEXT_HINT} />
          <Text style={s.errorText}>{error}</Text>
          <Pressable style={s.retryBtn} onPress={() => { setLoading(true); loadToday(); }}>

            <Text style={s.retryBtnText}>{t('attendance.reload')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      <View style={[s.safeTop, { height: insets.top }]} />
      <Header onBack={() => router.back()} title={t('attendance.headerCheckIn')} />
      <TabBar topTab={topTab} setTopTab={setTopTab} tabWorkLabel={t('attendance.tabWork')} tabOutsideLabel={t('attendance.tabOutside')} />

      {topTab === 'work' ? (
        /* =================== 上下班打卡 =================== */
        <ScrollView
          style={s.body}
          contentContainerStyle={s.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          {/* 日期 */}
          <Text style={s.dateText}>{formatDate((key, opts) => t(key as any, opts))}</Text>

          {/* 地图卡片 */}
          <View style={s.mapCard}>
            <View style={s.mapContainer}>
              {location ? (
                <StaticTileMap
                  latitude={location.latitude}
                  longitude={location.longitude}
                  zoom={16}
                  width={SCREEN_W - 32}
                  height={160}
                />
              ) : (
                <View style={s.mapFallback}>
                  <ActivityIndicator size="small" color={BLUE} />
                  <Text style={s.mapFallbackText}>{t('attendance.locating')}</Text>
                </View>
              )}

              {/* 重新定位按钮 */}
              <Pressable style={s.relocateBtn} onPress={refreshLocation} hitSlop={8}>
                {locating ? (
                  <ActivityIndicator size="small" color={BLUE} />
                ) : (
                  <IconFA name="crosshairs" size={16} color={BLUE} />
                )}
              </Pressable>
            </View>

            {/* 地点信息栏 */}
            <View style={s.locationBar}>
              <View style={s.locationIconWrap}>
                {locating ? (
                  <ActivityIndicator size="small" color={BLUE} />
                ) : (
                  <IconFA name="map-marker" size={14} color={BLUE} />
                )}
              </View>
              <View style={s.locationTextWrap}>
                <Text style={[s.locationName, locating && s.locationNameLocating]} numberOfLines={1}>
                  {locating ? t('attendance.relocate') : (locationDisplayName || t('attendance.unknownLocation'))}
                </Text>
                {!locating && !!locationAddress && (
                  <Text style={s.locationAddr} numberOfLines={1}>{locationAddress}</Text>
                )}
              </View>
            </View>

            {/* 范围状态 */}
            {!locating && inRange !== null && (
              <View style={[s.rangeBar, inRange ? s.rangeBarIn : s.rangeBarOut]}>
                <View style={[s.rangeDot, inRange ? s.rangeDotIn : s.rangeDotOut]} />
                <Text style={[s.rangeText, inRange ? s.rangeTextIn : s.rangeTextOut]}>
                  {inRange
                    ? t('attendance.inRange', { name: nearestLocName })
                    : t('attendance.outOfRange') + (nearestDist !== null ? `，${t('attendance.outOfRangeDist', { name: nearestLocName, dist: nearestDist < 1000 ? nearestDist + 'm' : (nearestDist / 1000).toFixed(1) + 'km' })}` : '')
                  }
                </Text>
              </View>
            )}
            {!locating && locError && !__DEV__ && (
              <Pressable style={[s.rangeBar, s.rangeBarOut]} onPress={refreshLocation}>
                <View style={[s.rangeDot, s.rangeDotOut]} />
                <Text style={[s.rangeText, s.rangeTextOut]}>{t('attendance.clickRetry')}</Text>
              </Pressable>
            )}
          </View>

          {/* 打卡按钮 */}
          <View style={s.btnArea}>
            <Animated.View style={{ transform: [{ scale: Animated.multiply(scaleAnim, isDone ? 1 : pulseAnim) }] }}>
              <Pressable
                style={[s.bigBtn, isDone && s.bigBtnDone]}
                onPress={handleWorkCheckIn}
                disabled={isDone || checking}
              >
                <View style={[s.bigBtnOuter, isDone && s.bigBtnOuterDone]}>
                  {checking ? (
                    <ActivityIndicator size="large" color="#fff" />
                  ) : (
                    <>
                      <Text style={s.bigBtnLabel}>{actionLabel}</Text>
                      <Text style={s.bigBtnTime}>{currentTime}</Text>
                      {!!hintText && <Text style={s.bigBtnHint}>{hintText}</Text>}
                    </>
                  )}
                </View>
              </Pressable>
            </Animated.View>
          </View>

          {/* 今日记录 */}
          <View style={s.recordCard}>
            <Text style={s.recordTitle}>{t('attendance.todayRecord')}</Text>
            <TimelineRow t={t} label={t('attendance.checkIn')} time={shift?.checkInTime} record={checkInRec} />
            <TimelineRow t={t} label={t('attendance.checkOut')} time={shift?.checkOutTime} record={checkOutRec} isLast />
          </View>

          {/* 班次信息 */}
          {shift && (
            <View style={s.shiftCard}>
              <IconFA name="clock-o" size={14} color={TEXT_HINT} />
              <Text style={s.shiftText}>
                {shift.name ? `${shift.name}：` : ''}
                {shift.checkInTime ?? '--:--'} - {shift.checkOutTime ?? '--:--'}
              </Text>
            </View>
          )}
        </ScrollView>
      ) : (
        /* =================== 外出打卡 =================== */
        <ScrollView
          style={s.body}
          contentContainerStyle={s.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          <Text style={s.dateText}>{formatDate((key, opts) => t(key as any, opts))}</Text>

          {/* 地图卡片 */}
          <View style={s.mapCard}>
            <View style={s.mapContainer}>
              {location ? (
                <StaticTileMap
                  latitude={location.latitude}
                  longitude={location.longitude}
                  zoom={16}
                  width={SCREEN_W - 32}
                  height={160}
                />
              ) : (
                <View style={s.mapFallback}>
                  <ActivityIndicator size="small" color={BLUE} />
                  <Text style={s.mapFallbackText}>{t('attendance.locating')}</Text>
                </View>
              )}

              <Pressable style={s.relocateBtn} onPress={refreshLocation} hitSlop={8}>
                {locating ? (
                  <ActivityIndicator size="small" color={BLUE} />
                ) : (
                  <IconFA name="crosshairs" size={16} color={BLUE} />
                )}
              </Pressable>
            </View>
            <View style={s.locationBar}>
              <View style={s.locationIconWrap}>
                {locating ? (
                  <ActivityIndicator size="small" color={BLUE} />
                ) : (
                  <IconFA name="map-marker" size={14} color={BLUE} />
                )}
              </View>
              <View style={s.locationTextWrap}>
                <Text style={[s.locationName, locating && s.locationNameLocating]} numberOfLines={1}>
                  {locating ? t('attendance.relocate') : (locationDisplayName || t('attendance.unknownLocation'))}
                </Text>
                {!locating && !!locationAddress && (
                  <Text style={s.locationAddr} numberOfLines={1}>{locationAddress}</Text>
                )}
              </View>
            </View>
          </View>

          {/* 表单区域 */}
          <View style={s.formCard}>
            <Pressable style={s.formRow} onPress={() => setShowPhotoSheet(true)}>
              <Text style={s.formLabel}>{t('attendance.photoLabel')}</Text>
              <View style={s.formRight}>
                {outsidePhotoUri ? (
                  <View style={s.photoThumbWrap}>
                    <Image source={{ uri: outsidePhotoUri }} style={s.photoThumb} resizeMode="cover" />
                    <Pressable
                      style={s.photoDel}
                      onPress={(e) => { e.stopPropagation(); setOutsidePhotoUri(null); }}
                      hitSlop={8}
                    >
                      <Text style={s.photoDelText}>×</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Text style={s.formPlaceholder}>{t('attendance.photoPlaceholder')}</Text>
                )}
                <IconFA name="camera" size={16} color={TEXT_HINT} style={{ marginLeft: 8 }} />
              </View>
            </Pressable>
            <View style={s.formDivider} />
            <View style={s.formRow}>
              <Text style={s.formLabel}>{t('attendance.remarkLabel')}</Text>
              <SafeTextInput
                style={s.remarkInput}
                placeholder={t('attendance.remarkPlaceholder')}
                autoFocus={false}
                placeholderTextColor={TEXT_HINT}
                value={outsideRemark}
                onChangeText={setOutsideRemark}
                maxLength={200}
              />
            </View>
          </View>

          {/* 外出打卡按钮 */}
          <View style={s.btnArea}>
            <Animated.View style={{ transform: [{ scale: Animated.multiply(scaleAnim, pulseAnim) }] }}>
              <Pressable style={s.bigBtn} onPress={handleOutsideCheckIn} disabled={checking}>
                <View style={s.bigBtnOuter}>
                  {checking ? (
                    <ActivityIndicator size="large" color="#fff" />
                  ) : (
                    <>
                      <Text style={s.bigBtnLabel}>{t('attendance.outsideNth', { n: outsideCount + 1 })}</Text>
                      <Text style={s.bigBtnTime}>{currentTime}</Text>
                    </>
                  )}
                </View>
              </Pressable>
            </Animated.View>
          </View>

          {/* 外出记录 */}
          {outsideRecords.length > 0 && (() => {
            const roundLabels = getOutsideRoundLabels(outsideRecords);
            return (
              <View style={s.recordCard}>
                <Text style={s.recordTitle}>{t('attendance.outsideRecord')}</Text>
                {outsideRecords.map((r, i) => (
                  <View key={i} style={[s.outsideRow, i < outsideRecords.length - 1 && s.outsideRowBorder]}>
                    <View style={[s.outsideDot, { backgroundColor: r.type === 3 ? BLUE : GREEN }]} />
                    <View style={s.outsideContent}>
                      <View style={s.outsideTop}>
                        <Text style={s.outsideType}>{t('attendance.outsideNthPrefix', { n: roundLabels[i] })} {t('attendance.' + (TYPE_KEYS[r.type] ?? 'typeGoOut'))}</Text>
                        <Text style={s.outsideTime}>{timeHHMM(r.checkTime)}</Text>
                      </View>
                      {r.address && !isCoordString(r.address) && (
                        <Text style={s.outsideAddr} numberOfLines={1}>{r.address}</Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            );
          })()}
        </ScrollView>
      )}

      {/* 底部弹窗 */}
      <Modal visible={showPhotoSheet} transparent animationType="fade" onRequestClose={() => setShowPhotoSheet(false)}>
        <View style={s.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPhotoSheet(false)} />
          <View style={[s.sheetPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={s.sheetHandle} />
            <Pressable style={s.sheetItem} onPress={handleLaunchCamera}>
              <IconFA name="camera" size={18} color={TEXT_PRIMARY} />
              <Text style={s.sheetItemText}>{t('attendance.takePhoto')}</Text>
            </Pressable>
            <Pressable style={s.sheetItem} onPress={handleLaunchImageLibrary}>
              <IconFA name="image" size={18} color={TEXT_PRIMARY} />
              <Text style={s.sheetItemText}>{t('attendance.pickFromAlbum')}</Text>
            </Pressable>
            <View style={s.sheetDivider} />
            <Pressable style={s.sheetItem} onPress={() => setShowPhotoSheet(false)}>
              <Text style={s.sheetCancelText}>{t('settings.cancel')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Header ──────────────────────────────────────────────────────

function Header({ onBack, title }: { onBack?: () => void; title: string }) {
  return (
    <View style={s.header}>
      <Pressable onPress={onBack} style={s.headerBack} hitSlop={12}>
        <IconFA name="chevron-left" size={18} color={TEXT_PRIMARY} />
      </Pressable>
      <Text style={s.headerTitle}>{title}</Text>
      <View style={s.headerRight} />
    </View>
  );
}

// ─── TabBar ──────────────────────────────────────────────────────

function TabBar({ topTab, setTopTab, tabWorkLabel, tabOutsideLabel }: { topTab: 'work' | 'outside'; setTopTab: (t: 'work' | 'outside') => void; tabWorkLabel: string; tabOutsideLabel: string }) {
  return (
    <View style={s.tabBar}>
      <View style={s.tabTrack}>
        {(['work', 'outside'] as const).map((tab) => {
          const active = topTab === tab;
          const label = tab === 'work' ? tabWorkLabel : tabOutsideLabel;
          return (
            <Pressable key={tab} style={[s.tabItem, active && s.tabItemActive]} onPress={() => setTopTab(tab)}>
              <Text style={[s.tabText, active && s.tabTextActive]}>{label}</Text>
              {active && <View style={s.tabIndicator} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ─── TimelineRow ─────────────────────────────────────────────────

function TimelineRow({ t, label, time, record, isLast }: { t: (k: string) => string; label: string; time?: string; record?: AttendanceRecord; isLast?: boolean }) {
  const hasRecord = !!record;
  const style = hasRecord && record ? STATUS_STYLE[record.status] : null;
  const statusLabel = hasRecord && record && STATUS_KEYS[record.status] ? t('attendance.' + STATUS_KEYS[record.status]) : null;

  return (
    <View style={[s.tlRow, !isLast && s.tlRowBorder]}>
      <View style={s.tlLeft}>
        <View style={[s.tlDot, hasRecord ? s.tlDotDone : s.tlDotPending]} />
        {!isLast && <View style={s.tlLine} />}
      </View>
      <View style={s.tlContent}>
        <View style={s.tlMain}>
          <Text style={s.tlLabel}>{label}</Text>
          {hasRecord ? (
            <Text style={s.tlTime}>{timeHHMM(record!.checkTime)}</Text>
          ) : (
            <Text style={s.tlSchedule}>{time || '--:--'}</Text>
          )}
          {style && statusLabel && (
            <View style={[s.tlBadge, { backgroundColor: style.bg }]}>
              <Text style={[s.tlBadgeText, { color: style.color }]}>{statusLabel}</Text>
            </View>
          )}
        </View>
        {!hasRecord && <Text style={s.tlPending}>{t('attendance.notChecked')}</Text>}
        {hasRecord && record.address && !isCoordString(record.address) && (
          <Text style={s.tlAddr} numberOfLines={1}>{record.address}</Text>
        )}
      </View>
    </View>
  );
}

// ─── 样式 ────────────────────────────────────────────────────────

const BTN_SIZE = 120;

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: BG },
  safeTop: { backgroundColor: BG },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { fontSize: 14, color: TEXT_HINT, marginTop: 12 },
  errorText: { fontSize: 14, color: TEXT_SECONDARY, marginTop: 16, marginBottom: 20 },
  retryBtn: { paddingHorizontal: 28, paddingVertical: 10, backgroundColor: BLUE, borderRadius: 20 },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  body: { flex: 1 },
  bodyContent: { paddingBottom: 24, paddingHorizontal: 16 },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', height: 44, backgroundColor: BG, paddingHorizontal: 16 },
  headerBack: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: TEXT_PRIMARY },
  headerRight: { width: 36 },

  // TabBar
  tabBar: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: BG },
  tabTrack: { flexDirection: 'row', backgroundColor: '#E8E8EC', borderRadius: 10, padding: 3 },
  tabItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, position: 'relative' },
  tabItemActive: { backgroundColor: WHITE, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3 }, android: { elevation: 2 }, default: {} }) },
  tabText: { fontSize: 14, color: TEXT_HINT, fontWeight: '500' },
  tabTextActive: { color: TEXT_PRIMARY, fontWeight: '600' },
  tabIndicator: { position: 'absolute', bottom: 2, width: 20, height: 2, borderRadius: 1, backgroundColor: BLUE },

  // Date
  dateText: { fontSize: 13, color: TEXT_HINT, textAlign: 'center', marginTop: 8, marginBottom: 8 },

  // Map card
  mapCard: { backgroundColor: WHITE, borderRadius: 12, overflow: 'hidden', ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 10 }, android: { elevation: 3 }, default: {} }) },
  mapContainer: { height: 160, position: 'relative', overflow: 'hidden', backgroundColor: '#E8EDF2', borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  mapFallback: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: '#E8EDF2' },
  mapFallbackText: { fontSize: 12, color: TEXT_HINT, marginTop: 4 },
  relocateBtn: {
    position: 'absolute', bottom: 12, right: 12,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: WHITE, justifyContent: 'center', alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.15, shadowRadius: 3 }, android: { elevation: 3 }, default: {} }),
  },

  // Location bar
  locationBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 52, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BORDER },
  locationIconWrap: { width: 26, height: 26, borderRadius: 13, backgroundColor: BLUE_LIGHT, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  locationTextWrap: { flex: 1 },
  locationName: { fontSize: 14, color: TEXT_PRIMARY, fontWeight: '500' },
  locationNameLocating: { color: TEXT_HINT },
  locationAddr: { fontSize: 12, color: TEXT_HINT, marginTop: 2 },

  // Range bar
  rangeBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BORDER },
  rangeBarIn: { backgroundColor: '#F0FFF0' },
  rangeBarOut: { backgroundColor: '#FFF5F5' },
  rangeBarLocating: { backgroundColor: '#F7F8FA' },
  rangeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 8 },
  rangeDotIn: { backgroundColor: GREEN },
  rangeDotOut: { backgroundColor: RED },
  rangeText: { fontSize: 13, flex: 1 },
  rangeTextIn: { color: GREEN },
  rangeTextOut: { color: RED },
  rangeTextLocating: { fontSize: 13, color: TEXT_HINT },

  // Button area
  btnArea: { alignItems: 'center', paddingVertical: 30 },
  bigBtn: { alignItems: 'center', justifyContent: 'center' },
  bigBtnDone: {},
  bigBtnOuter: {
    width: BTN_SIZE, height: BTN_SIZE, borderRadius: BTN_SIZE / 2,
    backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ ios: { shadowColor: BLUE, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 12 }, android: { elevation: 8 }, default: {} }),
  },
  bigBtnOuterDone: { backgroundColor: GREEN },
  bigBtnLabel: { fontSize: 15, color: '#fff', fontWeight: '500', marginBottom: 2 },
  bigBtnTime: { fontSize: 26, fontWeight: '700', color: '#fff', fontVariant: ['tabular-nums'] },
  bigBtnHint: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  // Record card
  recordCard: { backgroundColor: WHITE, borderRadius: 12, padding: 16, marginTop: 0, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }, android: { elevation: 2 }, default: {} }) },
  recordTitle: { fontSize: 15, fontWeight: '600', color: TEXT_PRIMARY, marginBottom: 16 },

  // Timeline
  tlRow: { flexDirection: 'row', paddingBottom: 16 },
  tlRowBorder: {},
  tlLeft: { width: 24, alignItems: 'center' },
  tlDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4, borderWidth: 2 },
  tlDotDone: { backgroundColor: GREEN, borderColor: GREEN },
  tlDotPending: { backgroundColor: WHITE, borderColor: '#D0D5DD' },
  tlLine: { width: 1.5, flex: 1, backgroundColor: '#E5E6EB', marginTop: 4 },
  tlContent: { flex: 1, marginLeft: 12 },
  tlMain: { flexDirection: 'row', alignItems: 'center' },
  tlLabel: { fontSize: 15, color: TEXT_PRIMARY, fontWeight: '500', marginRight: 12 },
  tlSchedule: { fontSize: 14, color: TEXT_HINT },
  tlTime: { fontSize: 15, color: TEXT_PRIMARY, fontWeight: '500', marginRight: 8 },
  tlBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  tlBadgeText: { fontSize: 11, fontWeight: '600' },
  tlPending: { fontSize: 12, color: TEXT_HINT, marginTop: 4 },
  tlAddr: { fontSize: 12, color: TEXT_HINT, marginTop: 4 },

  // Shift card
  shiftCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: WHITE, borderRadius: 12, padding: 14, marginTop: 12, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }, android: { elevation: 2 }, default: {} }) },
  shiftText: { fontSize: 13, color: TEXT_SECONDARY, marginLeft: 8 },

  // Form card (outside)
  formCard: { backgroundColor: WHITE, borderRadius: 12, marginTop: 16, overflow: 'hidden', ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }, android: { elevation: 2 }, default: {} }) },
  formRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  formDivider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER, marginLeft: 16 },
  formLabel: { fontSize: 15, color: TEXT_PRIMARY, fontWeight: '500', width: 72 },
  formRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  formPlaceholder: { fontSize: 14, color: TEXT_HINT },
  photoThumbWrap: { position: 'relative', width: 40, height: 40, borderRadius: 8, overflow: 'hidden' },
  photoThumb: { width: 40, height: 40, borderRadius: 8 },
  photoDel: {
    position: 'absolute', top: -2, right: -2,
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  photoDelText: { color: '#fff', fontSize: 13, fontWeight: '600', lineHeight: 16 },
  remarkInput: { flex: 1, fontSize: 14, color: TEXT_PRIMARY, padding: 0, textAlign: 'right' },

  // Outside records
  outsideRow: { flexDirection: 'row', paddingVertical: 12, marginLeft: 4 },
  outsideRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: BORDER },
  outsideDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6, marginRight: 12 },
  outsideContent: { flex: 1 },
  outsideTop: { flexDirection: 'row', alignItems: 'center' },
  outsideType: { fontSize: 14, color: TEXT_SECONDARY, flex: 1 },
  outsideTime: { fontSize: 14, color: TEXT_PRIMARY, fontWeight: '500' },
  outsideAddr: { fontSize: 12, color: TEXT_HINT, marginTop: 4 },

  // Bottom sheet
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheetPanel: { backgroundColor: WHITE, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 8, paddingHorizontal: 20 },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#E5E6EB', alignSelf: 'center', marginBottom: 12 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  sheetItemText: { fontSize: 16, color: TEXT_PRIMARY, marginLeft: 12 },
  sheetDivider: { height: 8, backgroundColor: '#F7F8FA', marginHorizontal: -20 },
  sheetCancelText: { fontSize: 16, color: TEXT_HINT },
});
