/**
 * 打卡首页 —— 企业微信风格
 *
 * 顶部 Tab 切换：上下班打卡 | 外出打卡
 * 上下班：地图区 + 定位状态 + 大圆按钮 + 班次信息 + 今日记录
 * 外出：当前位置 + 备注 + 大圆按钮
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, Pressable, ScrollView, TextInput, StyleSheet,
  ActivityIndicator, Alert, Animated, RefreshControl, Dimensions, Platform, Image, Modal,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { config } from '@/src/config';
import { TencentMapWebView } from '@/src/components/attendance/TencentMapWebView';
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

// ─── 常量 & 工具 ───────────────────────────────────────────────

const { width: SCREEN_W } = Dimensions.get('window');
const GRAY_BG = '#EDEDED';
const GRAY_CARD = '#FAFAFA';
const GRAY_ACCENT = '#666';
const GRAY_BORDER = '#e0e0e0';
const GRAY_DONE = '#555';
const BLUE = '#1E6FFF';
const ORANGE = '#F0A030';
const ORANGE_LIGHT = '#FFF8ED';
const ORANGE_RING = '#F5B042';
const GREEN = '#07C160';
const RED = '#FA5151';

const STATUS_MAP: Record<number, { label: string; color: string }> = {
  0: { label: '正常', color: GREEN },
  1: { label: '迟到', color: RED },
  2: { label: '早退', color: '#ED6A0C' },
  3: { label: '缺卡', color: RED },
  4: { label: '补卡', color: '#576B95' },
  5: { label: '外勤', color: '#576B95' },
};

const TYPE_MAP: Record<number, string> = { 1: '上班', 2: '下班', 3: '外出', 4: '外出返回' };

/** 为外出记录列表计算每条是「第几次」外出/外出返回（按顺序：外出=新一轮，外出返回=同一次） */
function getOutsideRoundLabels(outs: AttendanceRecord[]): number[] {
  const labels: number[] = [];
  let round = 0;
  for (const r of outs) {
    if (r.type === 3) {
      round += 1;
      labels.push(round);
    } else {
      labels.push(round);
    }
  }
  return labels;
}

function timeHHMM(s?: string): string {
  if (!s) return '--:--';
  const d = new Date(s);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function nowHHMM(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
}

/** 是否为纯经纬度字符串（逆地理未返回地址时） */
function isCoordString(s: string): boolean {
  return /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test((s || '').trim());
}

/** 地图可用（仅原生端；Web 不渲染 MapView） */
const MAP_AVAILABLE = Platform.OS === 'ios' || Platform.OS === 'android';
/** 使用腾讯地图（配置了 Key 时优先，效果更好看） */
const USE_TENCENT_MAP = !!config.TENCENT_MAP_KEY;

// ─── 主组件 ─────────────────────────────────────────────────────

export default function CheckInScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  // 顶部 Tab
  const [topTab, setTopTab] = useState<'work' | 'outside'>('work');

  // 数据状态
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [todayData, setTodayData] = useState<TodayAttendanceVO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(nowHHMM());
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [locating, setLocating] = useState(true);
  const [inRange, setInRange] = useState<boolean | null>(null);
  const [nearestLocName, setNearestLocName] = useState<string>('打卡地点');

  // 外出打卡
  const [outsideRemark, setOutsideRemark] = useState('');
  const [outsidePhotoUri, setOutsidePhotoUri] = useState<string | null>(null);
  const [showPhotoSheet, setShowPhotoSheet] = useState(false);

  // 腾讯地图加载失败时回退到系统地图（如 Key 使用签名校验会失败）
  const [useTencentMap, setUseTencentMap] = useState(USE_TENCENT_MAP);

  // 按钮动画
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // ── 加载今日数据 ──
  const loadToday = useCallback(async () => {
    setError(null);
    try {
      const data = await getAttendanceToday();
      setTodayData(data);
    } catch (e: any) {
      setError(e?.message ?? '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadToday(); }, [loadToday]);

  // ── 获取定位 ──
  const refreshLocation = useCallback(async () => {
    setLocating(true);
    const loc = await getCurrentLocation();
    setLocation(loc);
    setLocating(false);
  }, []);

  useEffect(() => { refreshLocation(); }, [refreshLocation]);

  // ── 判断是否在范围内 & 最近打卡地点 ──
  useEffect(() => {
    if (!location || !todayData?.locations?.length) {
      setInRange(null);
      return;
    }
    let minDist = Infinity;
    let minName = '打卡地点';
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
  }, [location, todayData]);

  // ── 时钟 ──
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(nowHHMM()), 1000);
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
      Animated.timing(scaleAnim, { toValue: 0.93, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
  };

  // ── 上下班打卡 ──
  const handleWorkCheckIn = useCallback(async () => {
    if (!todayData || todayData.nextAction === 'done') return;
    if (!location) { Alert.alert('提示', '正在获取定位，请稍候'); return; }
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
      Alert.alert('打卡成功', res.message || `${TYPE_MAP[type]}打卡成功`);
      await loadToday();
    } catch (e: any) {
      Alert.alert('打卡失败', e?.message ?? '请重试');
    } finally {
      setChecking(false);
    }
  }, [todayData, location, loadToday]);

  // ── 外出打卡（备注 + 拍照一并提交，与 Web 端打卡记录联动；拍照走基础设施文件上传，不入企业云盘） ──
  const handleOutsideCheckIn = useCallback(async () => {
    if (!location) { Alert.alert('提示', '正在获取定位，请稍候'); return; }
    animateBtn();
    const wifi = await getCurrentWifi();
    let photoUrl: string | undefined;
    if (outsidePhotoUri) {
      try {
        photoUrl = await uploadInfraFile({
          uri: outsidePhotoUri,
          fileName: `attendance_${Date.now()}.jpg`,
        });
      } catch (e: any) {
        // 拍照上传失败不阻塞打卡，仍提交记录（无 photoUrl），保证 Web 端有数据
        photoUrl = undefined;
      }
    }
    const params: CheckInParams = {
      type: 3, latitude: location.latitude, longitude: location.longitude,
      address: location.address, wifiName: wifi?.ssid, wifiMac: wifi?.bssid,
      deviceId: getDeviceId(), remark: outsideRemark || undefined, photoUrl,
    };
    setChecking(true);
    try {
      const res = await checkIn(params);
      Alert.alert('打卡成功', res.message || '外出打卡成功');
      setOutsideRemark('');
      setOutsidePhotoUri(null);
      await loadToday();
    } catch (e: any) {
      Alert.alert('打卡失败', e?.message ?? '请重试');
    } finally {
      setChecking(false);
    }
  }, [location, outsideRemark, outsidePhotoUri, todayData, loadToday]);

  // ── 外出打卡：拍照 / 从相册选择（底部弹窗） ──
  const handleLaunchCamera = useCallback(async () => {
    setShowPhotoSheet(false);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('提示', '需要相机权限才能拍摄打卡照片');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setOutsidePhotoUri(result.assets[0].uri);
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('simulator') || msg.includes('not available')) {
        Alert.alert('提示', '模拟器不支持相机，请使用「从相册选择」或真机测试');
      } else {
        Alert.alert('提示', msg || '拍照失败');
      }
    }
  }, []);

  const handleLaunchImageLibrary = useCallback(async () => {
    setShowPhotoSheet(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('提示', '需要相册权限才能选择照片');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;
    setOutsidePhotoUri(result.assets[0].uri);
  }, []);

  const handleShowPhotoPicker = useCallback(() => {
    setShowPhotoSheet(true);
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

  const actionLabel = nextAction === 'check_in' ? '上班打卡' : nextAction === 'check_out' ? '下班打卡' : '今日已完成';
  const hintText = nextAction === 'check_in' && shift?.checkInTime
    ? `请 ${shift.checkInTime} 前打卡`
    : nextAction === 'check_out' && shift?.checkOutTime
      ? `${shift.checkOutTime} 后打卡`
      : '';

  // 地点展示：逆地理失败时显示「当前定位」替代纯经纬度
  const locationLabel = !location
    ? '获取定位中...'
    : isCoordString(location.address)
      ? '当前定位'
      : location.address;
  const locationSubLabel = location && isCoordString(location.address)
    ? `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`
    : '';

  const mapRegion = location
    ? {
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }
    : { latitude: 39.9, longitude: 116.4, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  // ── Loading / Error ──
  if (loading) {
    return (
      <View style={[s.page, { paddingTop: insets.top }]}>
        <View style={s.centered}>
          <ActivityIndicator size="large" color={BLUE} />
          <Text style={s.loadingText}>加载中...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[s.page, { paddingTop: insets.top }]}>
        <View style={[s.safeTop, { height: insets.top }]} />
        <Header onBack={() => router.back()} />
        <TabBar topTab={topTab} setTopTab={setTopTab} />
        <View style={s.centered}>
          <Text style={s.errorText}>{error}</Text>
          <Pressable style={s.retryBtn} onPress={() => { setLoading(true); loadToday(); }}>
            <Text style={s.retryBtnText}>重试</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      {/* 顶部安全区 */}
      <View style={[s.safeTop, { height: insets.top }]} />

      {/* Header + Tab 栏（右侧格式：header 独立，Tab 在下方） */}
      <Header onBack={() => router.back()} />
      <TabBar topTab={topTab} setTopTab={setTopTab} />

      {topTab === 'work' ? (
        /* =================== 上下班打卡 =================== */
        <ScrollView
          style={s.body}
          contentContainerStyle={s.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={s.cardWrap}>
          {/* 地图区域：企业微信风格，地图 + 地点 */}
          <View style={s.mapArea}>
            <View style={s.mapPlaceholder}>
              {useTencentMap ? (
                <TencentMapWebView
                  mapKey={config.TENCENT_MAP_KEY}
                  center={{ lat: mapRegion.latitude, lng: mapRegion.longitude }}
                  userLocation={location ? { lat: location.latitude, lng: location.longitude } : null}
                  locations={todayData?.locations ?? []}
                  style={{ width: '100%', height: 220 }}
                  onLoadFailure={() => setUseTencentMap(false)}
                />
              ) : MAP_AVAILABLE ? (
                <MapView
                  style={StyleSheet.absoluteFill}
                  region={mapRegion}
                  showsUserLocation
                  showsMyLocationButton={false}
                >
                  {(todayData?.locations ?? []).map((loc) => (
                    <Marker
                      key={loc.id}
                      coordinate={{ latitude: loc.latitude, longitude: loc.longitude }}
                      title={loc.name}
                      pinColor={BLUE}
                    />
                  ))}
                </MapView>
              ) : (
                <View style={s.mapFallbackBg} />
              )}
              {/* 范围提示：白底 + 红框/绿框，参考企业微信 */}
              {!locating && inRange !== null && (
                <View style={[s.rangeBadge, inRange ? s.rangeBadgeIn : s.rangeBadgeOut]}>
                  <Text style={[s.rangeBadgeText, inRange ? s.rangeBadgeTextIn : s.rangeBadgeTextOut]}>
                    {inRange ? '已在打卡范围内' : '不在打卡范围内'}
                  </Text>
                  {!inRange && (
                    <Pressable style={s.rangeBadgeHelpWrap} onPress={() => {}}>
                      <Text style={s.rangeBadgeSub}>有疑问？</Text>
                      <Text style={s.rangeBadgeHelpLink}>查看帮助</Text>
                      <Text style={s.rangeBadgeSub}> {'>'}</Text>
                    </Pressable>
                  )}
                </View>
              )}
              {locating && (
                <View style={[s.rangeBadge, s.rangeBadgeGray]}>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={[s.rangeBadgeText, s.rangeBadgeGrayText, { marginLeft: 6 }]}>定位中...</Text>
                </View>
              )}
              {/* 地图区底部：地点名称 + 坐标（逆地理失败时） */}
              <View style={s.mapContent}>
                <Text style={s.mapAddress} numberOfLines={1}>{locationLabel}</Text>
                {locationSubLabel ? <Text style={s.mapAddressSub} numberOfLines={1}>{locationSubLabel}</Text> : null}
              </View>
              {/* 打卡地点标注 */}
              <View style={s.mapPin}>
                <Text style={s.mapPinIcon}>📍</Text>
                <Text style={s.mapPinText}>{nearestLocName}</Text>
              </View>
            </View>
          </View>

          {/* 打卡按钮区域 */}
          <View style={s.btnArea}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Pressable
                style={[s.bigBtn, isDone && s.bigBtnDone]}
                onPress={handleWorkCheckIn}
                disabled={isDone || checking}
              >
                {/* 外圈 */}
                <View style={[s.bigBtnRing, isDone && s.bigBtnRingDone]}>
                  <View style={[s.bigBtnInner, isDone && s.bigBtnInnerDone]}>
                    {checking ? (
                      <ActivityIndicator size="large" color={isDone ? '#fff' : '#333'} />
                    ) : (
                      <>
                        <Text style={[s.bigBtnLabel, isDone && s.bigBtnLabelDone]}>{actionLabel}</Text>
                        <Text style={[s.bigBtnTime, isDone && s.bigBtnTimeDone]}>{currentTime}</Text>
                        {!!hintText && <Text style={s.bigBtnHint}>{hintText}</Text>}
                      </>
                    )}
                  </View>
                </View>
              </Pressable>
            </Animated.View>

            {/* 今日打卡记录时间线（仅上班/下班，不显示外出） */}
            <View style={s.timeline}>
              <TimelineRow
                label="上班"
                time={shift?.checkInTime}
                record={checkInRec}
              />
              <TimelineRow
                label="下班"
                time={shift?.checkOutTime}
                record={checkOutRec}
              />
            </View>
          </View>

          {/* 底部班次信息 */}
          {shift && (
            <Pressable style={s.shiftBar}>
              <Text style={s.shiftBarText}>
                上班 {shift.checkInTime ?? '--:--'}  -  下班 {shift.checkOutTime ?? '--:--'}
              </Text>
              <Text style={s.shiftBarArrow}>{'>'}</Text>
            </Pressable>
          )}
          </View>
        </ScrollView>
      ) : (
        /* =================== 外出打卡 =================== */
        <ScrollView
          style={s.body}
          contentContainerStyle={s.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={s.cardWrap}>
          {/* 地图区域：地图 + 地点 */}
          <View style={s.mapArea}>
            <View style={[s.mapPlaceholder, s.mapPlaceholderSmall]}>
              {useTencentMap ? (
                <TencentMapWebView
                  mapKey={config.TENCENT_MAP_KEY}
                  center={{ lat: mapRegion.latitude, lng: mapRegion.longitude }}
                  userLocation={location ? { lat: location.latitude, lng: location.longitude } : null}
                  locations={[]}
                  style={{ width: '100%', height: 140 }}
                  onLoadFailure={() => setUseTencentMap(false)}
                />
              ) : MAP_AVAILABLE ? (
                <MapView
                  style={StyleSheet.absoluteFill}
                  region={mapRegion}
                  showsUserLocation
                  showsMyLocationButton={false}
                >
                  {location && <Marker coordinate={{ latitude: location.latitude, longitude: location.longitude }} title="外出打卡" />}
                </MapView>
              ) : (
                <View style={s.mapFallbackBg} />
              )}
              <View style={s.mapContent}>
                <Text style={s.mapAddress} numberOfLines={1}>{locationLabel}</Text>
                {locationSubLabel ? <Text style={s.mapAddressSub} numberOfLines={1}>{locationSubLabel}</Text> : null}
              </View>
            </View>
          </View>

          {/* 打卡图片 + 打卡备注：浅灰圆角区域，左右留间距 */}
          <View style={s.outsideFormCard}>
            <Pressable style={[s.outsideFormRow, s.outsideFormRowFirst]} onPress={handleShowPhotoPicker}>
              <Text style={s.outsideFormLabel}>打卡图片</Text>
              {outsidePhotoUri ? (
                <View style={s.outsideFormPhotoWrap}>
                  <View style={s.outsideFormPhotoThumbWrap}>
                    <Image source={{ uri: outsidePhotoUri }} style={s.outsideFormPhotoThumb} resizeMode="cover" />
                    <Pressable
                      style={s.outsideFormPhotoDel}
                      onPress={(e) => { e.stopPropagation(); setOutsidePhotoUri(null); }}
                      hitSlop={8}
                    >
                      <Text style={s.outsideFormPhotoDelText}>×</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Text style={s.outsideFormPlaceholder}>拍摄水印照片</Text>
              )}
              <IconFA name="camera" size={18} color="#999" style={s.outsideFormIcon} />
            </Pressable>
            <View style={[s.outsideFormRow, s.outsideFormRowNotFirst]}>
              <Text style={s.outsideFormLabel}>打卡备注</Text>
              <TextInput
                style={s.outsideRemarkInput}
                placeholder="填写拜访记录"
                placeholderTextColor="#b2b2b2"
                value={outsideRemark}
                onChangeText={setOutsideRemark}
                maxLength={200}
              />
            </View>
          </View>

          {/* 外出打卡按钮 */}
          <View style={s.btnArea}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Pressable style={s.bigBtn} onPress={handleOutsideCheckIn} disabled={checking}>
                <View style={s.bigBtnRing}>
                  <View style={s.bigBtnInner}>
                    {checking ? (
                      <ActivityIndicator size="large" color="#333" />
                    ) : (
                      <>
                        <Text style={s.bigBtnLabel}>第 {outsideCount + 1} 次外出</Text>
                        <Text style={s.bigBtnTime}>{currentTime}</Text>
                      </>
                    )}
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </View>

          {/* 外出记录（带第几次） */}
          {outsideRecords.length > 0 && (() => {
            const roundLabels = getOutsideRoundLabels(outsideRecords);
            return (
              <View style={s.outsideHistory}>
                <Text style={s.outsideHistoryTitle}>外出记录</Text>
                {outsideRecords.map((r, i) => (
                  <View key={i} style={s.outsideHistoryRow}>
                    <View style={s.outsideHistoryDot} />
                    <Text style={s.outsideHistoryType}>第{roundLabels[i]}次 {TYPE_MAP[r.type]}</Text>
                    <Text style={s.outsideHistoryTime}>{timeHHMM(r.checkTime)}</Text>
                    {r.address && (
                      <Text style={s.outsideHistoryAddr} numberOfLines={1}>{r.address}</Text>
                    )}
                  </View>
                ))}
              </View>
            );
          })()}
          </View>
        </ScrollView>
      )}

      {/* 底部弹窗：拍照 / 从相册选择 / 取消 */}
      <Modal
        visible={showPhotoSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoSheet(false)}
      >
        <View style={s.photoSheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPhotoSheet(false)} />
          <View style={[s.photoSheetPanel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Pressable style={s.photoSheetItem} onPress={handleLaunchCamera}>
              <Text style={s.photoSheetItemText}>拍照</Text>
            </Pressable>
            <Pressable style={s.photoSheetItem} onPress={handleLaunchImageLibrary}>
              <Text style={s.photoSheetItemText}>从相册选择</Text>
            </Pressable>
            <Pressable style={[s.photoSheetItem, s.photoSheetItemCancel]} onPress={() => setShowPhotoSheet(false)}>
              <Text style={s.photoSheetItemTextCancel}>取消</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── 子组件：顶部 Header ────────────────────────────────────────

/** Header：返回 + 标题（无右侧菜单） */
function Header({ onBack }: { onBack?: () => void }) {
  return (
    <View style={s.header}>
      <Pressable onPress={onBack} style={s.headerBack} hitSlop={12}>
        <Text style={s.headerBackIcon}>{'‹'}</Text>
      </Pressable>
      <Text style={s.headerTitle}>打卡</Text>
      <View style={s.headerRight} />
    </View>
  );
}

/** Tab 栏：上下班打卡 | 外出打卡（ segmented 风格：单容器 + 相邻两段） */
function TabBar({
  topTab,
  setTopTab,
}: {
  topTab: 'work' | 'outside';
  setTopTab: (t: 'work' | 'outside') => void;
}) {
  return (
    <View style={s.tabBar}>
      <View style={s.tabTrack}>
        <Pressable
          style={[
            s.tabItem,
            s.tabItemLeft,
            topTab === 'work' && s.tabItemActive,
          ]}
          onPress={() => setTopTab('work')}
        >
          <Text style={[s.tabText, topTab === 'work' && s.tabTextActive]}>上下班打卡</Text>
        </Pressable>
        <Pressable
          style={[
            s.tabItem,
            s.tabItemRight,
            topTab === 'outside' && s.tabItemActive,
          ]}
          onPress={() => setTopTab('outside')}
        >
          <Text style={[s.tabText, topTab === 'outside' && s.tabTextActive]}>外出打卡</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── 子组件：时间线行 ───────────────────────────────────────────

function TimelineRow({
  label, time, record,
}: {
  label: string;
  time?: string;
  record?: AttendanceRecord;
}) {
  const hasRecord = !!record;
  const status = hasRecord ? STATUS_MAP[record.status] : null;

  return (
    <View style={s.tlRow}>
      <View style={[s.tlDot, hasRecord ? s.tlDotDone : s.tlDotPending]} />
      <View style={s.tlContent}>
        <View style={s.tlMain}>
          <Text style={s.tlLabel}>{label}</Text>
          {time && !hasRecord && <Text style={s.tlSchedule}>{time}</Text>}
          {hasRecord && (
            <>
              <Text style={s.tlTime}>{timeHHMM(record.checkTime)}</Text>
              {status && (
                <View style={[s.tlBadge, { backgroundColor: status.color }]}>
                  <Text style={s.tlBadgeText}>{status.label}</Text>
                </View>
              )}
            </>
          )}
        </View>
        {!hasRecord && <Text style={s.tlPending}>未打卡</Text>}
      </View>
    </View>
  );
}

// ─── 样式 ───────────────────────────────────────────────────────

const BTN_SIZE = 160;
const RING_SIZE = BTN_SIZE + 16;

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: GRAY_BG },
  safeTop: { backgroundColor: GRAY_BG },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { fontSize: 14, color: '#888', marginTop: 12 },
  errorText: { fontSize: 14, color: '#C00', marginBottom: 16 },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 10, backgroundColor: BLUE, borderRadius: 6 },
  retryBtnText: { color: '#fff', fontSize: 14 },
  body: { flex: 1 },
  bodyContent: { paddingBottom: 32, paddingHorizontal: 12 },
  cardWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FAFAFA',
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: GRAY_BG,
    paddingHorizontal: 12,
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36, alignItems: 'flex-end', justifyContent: 'center' },
  headerMenuIcon: { fontSize: 20, color: '#333', letterSpacing: 2 },
  // ── Tab 栏（无容器底色，未选中更浅灰） ──
  tabBar: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: GRAY_BG,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  tabTrack: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    borderRadius: 10,
    padding: 0,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e5e5e5',
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  tabItemLeft: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  tabItemRight: {
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  tabItemActive: {
    backgroundColor: '#fff',
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  tabText: { fontSize: 15, color: '#888' },
  tabTextActive: { color: '#333', fontWeight: '600' },

  // ── 地图区域 ──
  mapArea: { backgroundColor: '#FAFAFA' },
  mapPlaceholder: {
    height: 220, backgroundColor: '#E8EDF2',
    justifyContent: 'center', alignItems: 'center',
    position: 'relative', overflow: 'hidden',
  },
  mapPlaceholderSmall: { height: 140 },
  mapFallbackBg: { ...StyleSheet.absoluteFillObject, backgroundColor: '#E8EDF2' },
  mapContent: {
    position: 'absolute', bottom: 12, left: 0, right: 0,
    alignItems: 'center',
  },
  mapAddress: { fontSize: 13, color: '#333', fontWeight: '500', backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  mapAddressSub: { fontSize: 11, color: '#666', marginTop: 2, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },

  // 范围提示气泡（在范围内绿 / 不在范围内红，逻辑相关）
  rangeBadge: {
    position: 'absolute', top: 16, alignSelf: 'center',
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff',
  },
  rangeBadgeIn: { borderWidth: 1.5, borderColor: GREEN },
  rangeBadgeOut: { borderWidth: 1.5, borderColor: RED },
  rangeBadgeText: { fontSize: 14, fontWeight: '600' },
  rangeBadgeTextIn: { color: GREEN },
  rangeBadgeTextOut: { color: RED },
  rangeBadgeHelpWrap: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  rangeBadgeHelpLink: { fontSize: 12, color: RED, textDecorationLine: 'underline' },
  rangeBadgeSub: { fontSize: 12, color: '#666' },
  rangeBadgeGray: { backgroundColor: '#999', borderWidth: 0 },
  rangeBadgeGrayText: { color: '#fff' },

  // 打卡地点标注
  mapPin: {
    position: 'absolute', bottom: 50, left: 20,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  mapPinIcon: { fontSize: 16, marginRight: 4 },
  mapPinText: { fontSize: 12, color: '#333' },

  // ── 打卡按钮区域（逻辑相关：橙圈/米色未完成、绿色已完成） ──
  btnArea: { alignItems: 'center', paddingVertical: 28, backgroundColor: '#FAFAFA', marginTop: 1 },
  bigBtn: { alignItems: 'center', justifyContent: 'center' },
  bigBtnDone: {},
  bigBtnRing: {
    width: RING_SIZE, height: RING_SIZE, borderRadius: RING_SIZE / 2,
    borderWidth: 4, borderColor: ORANGE_RING,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  bigBtnRingDone: { borderColor: GREEN },
  bigBtnInner: {
    width: BTN_SIZE, height: BTN_SIZE, borderRadius: BTN_SIZE / 2,
    backgroundColor: ORANGE_LIGHT,
    alignItems: 'center', justifyContent: 'center',
  },
  bigBtnInnerDone: { backgroundColor: GREEN },
  bigBtnLabel: { fontSize: 16, color: '#333', fontWeight: '500', marginBottom: 2 },
  bigBtnLabelDone: { color: '#fff' },
  bigBtnTime: { fontSize: 30, fontWeight: '700', color: '#333' },
  bigBtnTimeDone: { color: '#fff' },
  bigBtnHint: { fontSize: 11, color: '#999', marginTop: 4 },

  // ── 时间线 ──
  timeline: { marginTop: 24, paddingHorizontal: 32, width: '100%' },
  tlRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  tlDot: {
    width: 10, height: 10, borderRadius: 5, marginTop: 4, marginRight: 12,
    borderWidth: 2,
  },
  tlDotDone: { backgroundColor: GREEN, borderColor: GREEN },
  tlDotPending: { backgroundColor: '#fff', borderColor: '#ccc' },
  tlContent: { flex: 1 },
  tlMain: { flexDirection: 'row', alignItems: 'center' },
  tlLabel: { fontSize: 14, color: '#333', fontWeight: '500', marginRight: 8 },
  tlSchedule: { fontSize: 13, color: '#999' },
  tlTime: { fontSize: 14, color: '#333', marginRight: 6 },
  tlBadge: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10 },
  tlBadgeText: { fontSize: 10, color: '#fff', fontWeight: '600' },
  tlPending: { fontSize: 12, color: '#bbb', marginTop: 2 },

  // ── 底部班次信息 ──
  shiftBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FAFAFA', marginTop: 1, paddingVertical: 14,
  },
  shiftBarText: { fontSize: 13, color: '#666' },
  shiftBarArrow: { fontSize: 13, color: '#ccc', marginLeft: 6 },

  // ── 外出打卡：浅灰圆角区域（打卡图片 + 打卡备注） ──
  outsideFormCard: {
    marginTop: 16,
    marginHorizontal: 12,
    backgroundColor: '#F0F0F0',
    borderRadius: 12,
    padding: 16,
    overflow: 'hidden',
  },
  outsideFormRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingVertical: 0,
  },
  outsideFormRowFirst: {},
  outsideFormRowNotFirst: {
    borderTopWidth: 0.5,
    borderTopColor: '#e0e0e0',
    marginTop: 8,
    paddingTop: 12,
    height: undefined,
    minHeight: 44,
  },
  outsideFormLabel: { fontSize: 15, color: '#333', fontWeight: '500', minWidth: 72 },
  outsideFormPlaceholder: { flex: 1, fontSize: 14, color: '#b2b2b2', marginLeft: 8 },
  outsideFormPhotoWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: 8, maxHeight: 44 },
  outsideFormPhotoThumbWrap: { position: 'relative', width: 36, height: 36, borderRadius: 6, overflow: 'hidden' },
  outsideFormPhotoThumb: { width: 36, height: 36, borderRadius: 6, backgroundColor: '#e0e0e0' },
  outsideFormPhotoDel: {
    position: 'absolute', top: 0, right: 0,
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center', justifyContent: 'center',
  },
  outsideFormPhotoDelText: { color: '#fff', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  outsideFormIcon: { marginLeft: 8 },

  // ── 底部弹窗（拍照/从相册选择） ──
  photoSheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  photoSheetPanel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingTop: 8,
    paddingHorizontal: 16,
  },
  photoSheetItem: {
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  photoSheetItemText: { fontSize: 16, color: '#333' },
  photoSheetItemCancel: { borderBottomWidth: 0, marginTop: 8 },
  photoSheetItemTextCancel: { fontSize: 16, color: '#888' },
  outsideRemarkInput: { flex: 1, fontSize: 14, color: '#333', padding: 0, marginLeft: 8 },

  // 外出记录
  outsideHistory: {
    backgroundColor: '#FAFAFA', marginTop: 12,
    borderRadius: 12, padding: 16,
  },
  outsideHistoryTitle: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 12 },
  outsideHistoryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  outsideHistoryDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE, marginRight: 10 },
  outsideHistoryType: { fontSize: 13, color: '#666', minWidth: 88 },
  outsideHistoryTime: { fontSize: 13, color: '#333', width: 50 },
  outsideHistoryAddr: { flex: 1, fontSize: 12, color: '#999', marginLeft: 8 },
});
