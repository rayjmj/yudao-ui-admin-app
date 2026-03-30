import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import {
  getAttendanceToday,
  checkIn,
  type TodayAttendanceVO,
  type CheckInParams,
  type AttendanceRecord,
} from '@/src/services/attendance/record';
import { uploadInfraFile } from '@/src/services/infra/file';
import {
  getCurrentLocation,
  getCurrentWifi,
  getDeviceId,
  haversineDistance,
  type LocationInfo,
} from '@/src/services/attendance/location';
import { nowHHMMSS , isCoordString } from '@/src/features/attendance/attendanceUtils';

export function useAttendanceList() {
  const { t } = useTranslation();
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
  const [workPhotoUri, setWorkPhotoUri] = useState<string | null>(null);
  /** 标记拍照来源：'work' 表示上下班打卡需要拍照，'outside' 表示外出打卡 */
  const [photoTarget, setPhotoTarget] = useState<'work' | 'outside'>('outside');
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const loadToday = useCallback(async () => {
    setError(null);
    try {
      const data = await getAttendanceToday();
      setTodayData(data);
    } catch (e: unknown) {
      setError((e as { message?: string })?.message ?? t('attendance.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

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

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  useEffect(() => {
    refreshLocation();
  }, [refreshLocation]);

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
      const dist = haversineDistance(
        location.latitude,
        location.longitude,
        loc.latitude,
        loc.longitude
      );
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

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(nowHHMMSS()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadToday(), refreshLocation()]);
    setRefreshing(false);
  }, [loadToday, refreshLocation]);

  const animateBtn = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.92,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleWorkCheckIn = useCallback(async () => {
    if (!todayData || todayData.nextAction === 'done') return;
    if (!location) {
      Alert.alert(
        t('settings.tip'),
        locError ? t('attendance.locateFailed') : t('attendance.locatingWait')
      );
      return;
    }
    // 需要拍照但还没拍，弹出拍照面板
    if (todayData.requirePhoto && !workPhotoUri) {
      setPhotoTarget('work');
      setShowPhotoSheet(true);
      return;
    }
    animateBtn();
    const type = todayData.nextAction === 'check_in' ? 1 : 2;
    const wifi = await getCurrentWifi();
    // 上传工作打卡照片
    let photoUrl: string | undefined;
    if (workPhotoUri) {
      try {
        photoUrl = await uploadInfraFile({
          uri: workPhotoUri,
          fileName: `attendance_${Date.now()}.jpg`,
        });
      } catch {
        photoUrl = undefined;
      }
    }
    const params: CheckInParams = {
      type,
      latitude: location.latitude,
      longitude: location.longitude,
      address: location.address,
      wifiName: wifi?.ssid,
      wifiMac: wifi?.bssid,
      deviceId: getDeviceId(),
      mockLocation: location.isMock,
      photoUrl,
    };
    setChecking(true);
    try {
      const res = await checkIn(params);
      Alert.alert(
        t('attendance.checkInSuccess'),
        res.message || t('attendance.checkInSuccess')
      );
      setWorkPhotoUri(null);
      await loadToday();
    } catch (e: unknown) {
      Alert.alert(
        t('attendance.checkInFailed'),
        (e as { message?: string })?.message ?? t('common.retry')
      );
    } finally {
      setChecking(false);
    }
  }, [todayData, location, locError, workPhotoUri, loadToday, t]);

  const handleOutsideCheckIn = useCallback(async () => {
    if (!location) {
      Alert.alert(
        t('settings.tip'),
        locError ? t('attendance.locateFailed') : t('attendance.locatingWait')
      );
      return;
    }
    // 外出打卡必须填写备注
    if (!outsideRemark || !outsideRemark.trim()) {
      Alert.alert(t('settings.tip'), t('attendance.outsideRemarkRequired'));
      return;
    }
    animateBtn();
    const wifi = await getCurrentWifi();
    let photoUrl: string | undefined;
    if (outsidePhotoUri) {
      try {
        photoUrl = await uploadInfraFile({
          uri: outsidePhotoUri,
          fileName: `attendance_${Date.now()}.jpg`,
        });
      } catch {
        photoUrl = undefined;
      }
    }
    const params: CheckInParams = {
      type: 3,
      latitude: location.latitude,
      longitude: location.longitude,
      address: location.address,
      wifiName: wifi?.ssid,
      wifiMac: wifi?.bssid,
      deviceId: getDeviceId(),
      remark: outsideRemark || undefined,
      photoUrl,
      mockLocation: location.isMock,
    };
    setChecking(true);
    try {
      const res = await checkIn(params);
      Alert.alert(
        t('attendance.checkInSuccess'),
        res.message || t('attendance.outsideSuccess')
      );
      setOutsideRemark('');
      setOutsidePhotoUri(null);
      await loadToday();
    } catch (e: unknown) {
      Alert.alert(
        t('attendance.checkInFailed'),
        (e as { message?: string })?.message ?? t('common.retry')
      );
    } finally {
      setChecking(false);
    }
  }, [location, locError, outsideRemark, outsidePhotoUri, loadToday, t]);

  const setPhotoUri = useCallback((uri: string) => {
    if (photoTarget === 'work') {
      setWorkPhotoUri(uri);
    } else {
      setOutsidePhotoUri(uri);
    }
  }, [photoTarget]);

  const handleLaunchCamera = useCallback(async () => {
    setShowPhotoSheet(false);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('settings.tip'), t('attendance.needCamera'));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setPhotoUri(result.assets[0].uri);
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? '';
      if (msg.includes('simulator') || msg.includes('not available')) {
        Alert.alert(t('settings.tip'), t('attendance.simulatorNoCamera'));
      } else {
        Alert.alert(t('settings.tip'), msg || t('attendance.photoFailed'));
      }
    }
  }, [t, setPhotoUri]);

  const handleLaunchImageLibrary = useCallback(async () => {
    setShowPhotoSheet(false);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('settings.tip'), t('attendance.needAlbum'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setPhotoUri(result.assets[0].uri);
    } catch (e: unknown) {
      if (__DEV__) {
        console.log('[ImagePicker] launchImageLibrary error:', (e as { message?: string })?.message);
      }
      Alert.alert(t('settings.tip'), t('attendance.albumFailed'));
    }
  }, [t, setPhotoUri]);

  const retryLoad = useCallback(() => {
    setLoading(true);
    loadToday();
  }, [loadToday]);

  const shift = todayData?.shift;
  const records = todayData?.records ?? [];
  const nextAction = todayData?.nextAction ?? 'done';
  const isDone = nextAction === 'done';
  const checkInRec = records.find((r) => r.type === 1);
  const checkOutRec = records.find((r) => r.type === 2);
  const outsideRecords = records.filter((r) => r.type === 3 || r.type === 4);
  const outsideCount = records.filter((r) => r.type === 3).length;

  const actionLabel =
    nextAction === 'check_in'
      ? t('attendance.actionCheckIn')
      : nextAction === 'check_out'
        ? t('attendance.actionCheckOut')
        : t('attendance.actionDone');

  const hintText =
    nextAction === 'check_in' && shift?.checkInTime
      ? t('attendance.beforeCheckIn', { time: shift.checkInTime })
      : nextAction === 'check_out' && shift?.checkOutTime
        ? t('attendance.afterCheckOut', { time: shift.checkOutTime })
        : '';

  const locationDisplayName = !location
    ? locError
      ? t('attendance.locateFailedShort')
      : t('attendance.gettingLocation')
    : location.poiName || (isCoordString(location.address) ? '' : location.address);

  const locationAddress = !location
    ? ''
    : isCoordString(location.address)
      ? ''
      : location.poiName
        ? location.address
        : '';

  return {
    loading,
    refreshing,
    checking,
    todayData,
    error,
    currentTime,
    location,
    locating,
    locError,
    inRange,
    nearestLocName,
    nearestDist,
    outsideRemark,
    setOutsideRemark,
    outsidePhotoUri,
    setOutsidePhotoUri,
    showPhotoSheet,
    setShowPhotoSheet,
    workPhotoUri,
    setWorkPhotoUri,
    photoTarget,
    setPhotoTarget,
    scaleAnim,
    pulseAnim,
    shift,
    records,
    nextAction,
    isDone,
    checkInRec,
    checkOutRec,
    outsideRecords,
    outsideCount,
    actionLabel,
    hintText,
    locationDisplayName,
    locationAddress,
    loadToday,
    refreshLocation,
    onRefresh,
    handleWorkCheckIn,
    handleOutsideCheckIn,
    handleLaunchCamera,
    handleLaunchImageLibrary,
    retryLoad,
  };
}
