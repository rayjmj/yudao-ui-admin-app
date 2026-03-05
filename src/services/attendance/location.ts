/**
 * 定位 & WiFi 工具封装
 * 集成 expo-location 获取真实 GPS 定位
 * WiFi 信息获取（需要原生模块支持）
 * iOS/Android 均支持运行时权限请求
 * 逆地理：优先 expo，失败时使用腾讯 WebService API 获取中文地址
 */
import * as Location from 'expo-location';
import Constants from 'expo-constants';
import { Platform, Alert, Linking } from 'react-native';
import { config } from '@/src/config';

const APP_NAME = Constants.expoConfig?.name ?? '芋道 App';

// ─── 类型 ───────────────────────────────────────────────────────

export type LocationInfo = {
  latitude: number;
  longitude: number;
  address: string;
  accuracy?: number;
};

export type WifiInfo = {
  ssid: string;
  bssid: string;  // MAC 地址
};

// ─── 定位 ───────────────────────────────────────────────────────

/** 请求定位权限（iOS/Android 会弹出系统授权框） */
export async function requestLocationPermission(): Promise<boolean> {
  const { status: foreground } = await Location.requestForegroundPermissionsAsync();
  if (foreground !== 'granted') {
    const message =
      Platform.OS === 'android'
        ? `打卡需要获取您的位置信息。请允许位置权限，或在 设置 → 应用 → ${APP_NAME} → 权限 中开启定位。`
        : '打卡需要获取您的位置信息，请在设置中开启定位权限。';
    Alert.alert('定位权限', message, [
      { text: '取消', style: 'cancel' },
      { text: '去设置', onPress: () => Linking.openSettings() },
    ]);
    return false;
  }
  return true;
}

/** 获取当前位置 */
export async function getCurrentLocation(): Promise<LocationInfo | null> {
  try {
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) return null;

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const { latitude, longitude } = location.coords;

    // 反地理编码：优先 expo，失败时用腾讯 WebService 获取中文地址
    let address = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    try {
      const [geocode] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geocode) {
        const parts = [
          (geocode as any).country,
          (geocode as any).region,
          geocode.city,
          geocode.district,
          geocode.street,
          geocode.streetNumber,
          geocode.name,
        ].filter(Boolean);
        if (parts.length > 0) {
          address = parts.join('');
        }
      }
    } catch {
      // expo 逆地理失败
    }
    // expo 仍返回经纬度时，使用腾讯逆地理（需配置 Key，返回中文地址）
    if (/^-?\d+\.\d+,?\s*-?\d+\.\d+$/.test(address.trim()) && config.TENCENT_MAP_KEY) {
      try {
        const tencentAddr = await reverseGeocodeTencent(latitude, longitude);
        if (tencentAddr) address = tencentAddr;
      } catch {
        // 腾讯逆地理失败，保留经纬度
      }
    }

    return {
      latitude,
      longitude,
      address,
      accuracy: location.coords.accuracy ?? undefined,
    };
  } catch (e) {
    console.warn('获取定位失败:', e);
    return null;
  }
}

/** 腾讯 WebService 逆地理：经纬度 → 中文地址（coord_type=5 表示 WGS84 输入） */
async function reverseGeocodeTencent(lat: number, lng: number): Promise<string | null> {
  const key = config.TENCENT_MAP_KEY;
  if (!key) return null;
  const url = `https://apis.map.qq.com/ws/geocoder/v1/?location=${lat},${lng}&key=${encodeURIComponent(key)}&coord_type=5`;
  const res = await fetch(url);
  const json = (await res.json()) as { status?: number; result?: { address?: string } };
  if (json.status === 0 && json.result?.address) return json.result.address;
  return null;
}

/** 计算两个经纬度之间的距离（米），Haversine 公式 */
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** 检查是否开启了虚拟定位（模拟定位） */
export function isMockLocation(location: Location.LocationObject): boolean {
  if (Platform.OS === 'android') {
    return !!(location as any).mocked;
  }
  // iOS 无直接检测方式，通过精度判断
  return (location.coords.accuracy ?? 0) > 500;
}

// ─── WiFi ───────────────────────────────────────────────────────

/**
 * 获取当前 WiFi 信息
 *
 * 注意：React Native 原生没有直接获取 WiFi 信息的 API，
 * 需要安装 react-native-wifi-reborn 或类似的原生模块。
 * 这里提供接口封装，暂时返回 null。
 *
 * iOS 13+ 需要 Access WiFi Information entitlement
 * Android 需要 ACCESS_WIFI_STATE + 精确定位权限
 */
export async function getCurrentWifi(): Promise<WifiInfo | null> {
  try {
    // TODO: 集成 react-native-wifi-reborn
    // import WifiManager from 'react-native-wifi-reborn';
    // const ssid = await WifiManager.getCurrentWifiSSID();
    // const bssid = await WifiManager.getBSSID();
    // return { ssid, bssid };
    return null;
  } catch {
    return null;
  }
}

// ─── 设备标识 ─────────────────────────────────────────────────

/** 获取设备标识（用于防作弊） */
export function getDeviceId(): string {
  // 简单实现：使用平台 + 时间戳哈希
  // 实际项目建议使用 expo-application 的 nativeApplicationVersion 或 installationId
  return `${Platform.OS}-${Platform.Version}`;
}
