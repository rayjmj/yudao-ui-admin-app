/**
 * 定位 & WiFi 工具封装
 * 集成 expo-location 获取 GPS 定位（Harmony 通过 shim 桥接到原生 geolocation）
 *
 * 开发模式下 GPS 不可用（如模拟器）时：
 * 1. 先尝试 IP 定位接口获取当前网络的大致真实位置（城市级）
 * 2. IP 定位也失败时回退到硬编码默认坐标
 */
import Constants from "expo-constants";
import * as Location from "expo-location";
import { Alert, Linking, Platform } from "react-native";

const APP_NAME = Constants.expoConfig?.name ?? "云效";

/** IP 定位也失败时的最终兜底坐标（北京天安门） */
const FALLBACK_LOCATION = { latitude: 39.9087, longitude: 116.3974 };

// ─── 类型 ───────────────────────────────────────────────────────

export type LocationInfo = {
  latitude: number;
  longitude: number;
  address: string;
  /** 简短地名，如「腾讯大厦」「中关村软件园」 */
  poiName: string;
  accuracy?: number;
  /** 是否疑似虚拟定位 */
  isMock?: boolean;
};

export type WifiInfo = {
  ssid: string;
  bssid: string;
};

// ─── 定位 ───────────────────────────────────────────────────────

export async function requestLocationPermission(): Promise<boolean> {
  try {
    const { status: foreground } =
      await Location.requestForegroundPermissionsAsync();
    if (foreground !== "granted") {
      if (__DEV__) {
        // 开发/模拟器：不弹权限提示，静默用 IP 定位
        return false;
      }
      if ((Platform.OS as string) === "harmony") {
        Alert.alert(
          "需要定位权限",
          "打卡功能需要获取位置信息。\n\n请前往：设置 → 隐私 → 权限管理 → 位置信息，找到本应用并允许。",
          [{ text: "我知道了" }],
        );
      } else {
        const message =
          Platform.OS === "android"
            ? `打卡需要获取您的位置信息。请允许位置权限，或在 设置 → 应用 → ${APP_NAME} → 权限 中开启定位。`
            : "打卡需要获取您的位置信息，请在设置中开启定位权限。";
        Alert.alert("定位权限", message, [
          { text: "取消", style: "cancel" },
          { text: "去设置", onPress: () => Linking.openSettings() },
        ]);
      }
      return false;
    }
    return true;
  } catch (e) {
    if (__DEV__) console.log("[Location] requestLocationPermission error:", e);
    return true;
  }
}

type IPLocationResult = {
  latitude: number;
  longitude: number;
  city?: string;
  region?: string;
};

let _cachedIPLocation: IPLocationResult | null = null;

async function tryDevIPFallback(): Promise<{
  latitude: number;
  longitude: number;
  accuracy: number;
  city?: string;
  region?: string;
}> {
  if (_cachedIPLocation) {
    return { ..._cachedIPLocation, accuracy: 1000 };
  }
  const ipLoc = await getLocationByIP();
  if (ipLoc) {
    _cachedIPLocation = ipLoc;
    return { ...ipLoc, accuracy: 1000 };
  }
  return {
    ...FALLBACK_LOCATION,
    accuracy: 50000,
    city: "北京",
    region: "天安门",
  };
}

/** 获取当前位置（含逆地理） */
export async function getCurrentLocation(): Promise<LocationInfo | null> {
  let latitude: number;
  let longitude: number;
  let accuracy: number | undefined;
  let ipCity = "";
  let ipRegion = "";
  let mock = false;

  try {
    const hasPermission = await requestLocationPermission();

    if (!hasPermission) {
      if (__DEV__) {
        const fb = await tryDevIPFallback();
        latitude = fb.latitude;
        longitude = fb.longitude;
        accuracy = fb.accuracy;
        ipCity = fb.city || "";
        ipRegion = fb.region || "";
      } else {
        return null;
      }
    } else {
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        latitude = location.coords.latitude;
        longitude = location.coords.longitude;
        accuracy = location.coords.accuracy ?? undefined;
        mock = isMockLocation(location);
      } catch (e: unknown) {
        if (__DEV__) {
          const fb = await tryDevIPFallback();
          latitude = fb.latitude;
          longitude = fb.longitude;
          accuracy = fb.accuracy;
          ipCity = fb.city || "";
          ipRegion = fb.region || "";
        } else {
          return null;
        }
      }
    }
  } catch (e: unknown) {
    if (__DEV__) {
      const fb = await tryDevIPFallback();
      latitude = fb.latitude;
      longitude = fb.longitude;
      accuracy = fb.accuracy;
      ipCity = fb.city || "";
      ipRegion = fb.region || "";
    } else {
      return null;
    }
  }

  // 逆地理（优先中文结果）
  let address = "";
  let poiName = "";

  // 1. BigDataCloud（免费，支持 localityLanguage=zh 返回中文地名，全球覆盖）
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`,
      { signal: controller.signal },
    );
    clearTimeout(timer);
    const json = await res.json();
    if (json?.countryName || json?.city || json?.locality) {
      const parts = [
        json.countryName,
        json.principalSubdivision,
        json.city,
        json.locality,
        json.street,
        json.streetNumber,
      ].filter(Boolean);
      if (parts.length > 0) {
        address = parts.join("");
        poiName =
          json.locality ||
          json.street ||
          json.city ||
          json.principalSubdivision ||
          "";
      }
    }
  } catch (_) {}

  // 2. Nominatim（OpenStreetMap 免费逆地理，accept-language=zh-CN）
  if (!address) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&accept-language=zh-CN`,
        {
          signal: controller.signal,
          headers: { "User-Agent": "YudaoApp/1.0" },
        },
      );
      clearTimeout(timer);
      const json = await res.json();
      if (json?.display_name) {
        address = json.display_name;
        poiName =
          json.name ||
          json.address?.amenity ||
          json.address?.building ||
          json.address?.road ||
          json.address?.neighbourhood ||
          "";
      }
    } catch (_) {}
  }

  // 3. expo 兜底（expo-location 由 shim 提供，返回设备语言）
  if (!address) {
    try {
      const [geocode] = await (
        Location as {
          reverseGeocodeAsync(opts: {
            latitude: number;
            longitude: number;
          }): Promise<
            {
              city?: string;
              region?: string;
              district?: string;
              street?: string;
              streetNumber?: string;
              name?: string;
              country?: string;
            }[]
          >;
        }
      ).reverseGeocodeAsync({ latitude, longitude });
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
          address = parts.join("");
          poiName = geocode.name || geocode.street || "";
        }
      }
    } catch (_) {}
  }

  // 3. IP 定位自带的城市信息兜底
  if (!address && (ipCity || ipRegion)) {
    address = [ipRegion, ipCity].filter(Boolean).join(" ");
    poiName = ipCity || ipRegion;
  }

  if (!address) {
    address = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
  }

  return {
    latitude,
    longitude,
    address,
    poiName: poiName || "",
    accuracy,
    isMock: mock,
  };
}

/**
 * 通过 IP 定位获取当前网络大致位置（无需 GPS，模拟器可用）
 * 优先腾讯，失败时用 ipapi.co 兜底（免费无需 Key）
 */
async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return await res.json();
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

async function getLocationByIP(): Promise<IPLocationResult | null> {
  // 1. ip-api.com（免费，HTTP，国内可达，lang=zh-CN 返回中文地名）
  try {
    const json = await fetchWithTimeout(
      "http://ip-api.com/json/?fields=status,lat,lon,city,regionName&lang=zh-CN",
    );
    if (json?.status === "success" && json.lat != null && json.lon != null) {
      return {
        latitude: json.lat,
        longitude: json.lon,
        city: json.city,
        region: json.regionName,
      };
    }
  } catch (_) {}

  // 2. ipwho.is（免费，HTTPS，带城市信息）
  try {
    const json = await fetchWithTimeout("https://ipwho.is/");
    if (json?.success && json.latitude != null && json.longitude != null) {
      return {
        latitude: json.latitude,
        longitude: json.longitude,
        city: json.city,
        region: json.region,
      };
    }
  } catch (_) {}

  // 3. ipapi.co 兜底（lang=zh 返回中文）
  try {
    const json = await fetchWithTimeout("https://ipapi.co/json/?lang=zh");
    if (json?.latitude != null && json?.longitude != null) {
      return {
        latitude: json.latitude,
        longitude: json.longitude,
        city: json.city,
        region: json.region,
      };
    }
  } catch (_) {}

  return null;
}

/** 计算两个经纬度之间的距离（米），Haversine 公式 */
export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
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

/** 检查是否开启了虚拟定位 */
export function isMockLocation(location: Location.LocationObject): boolean {
  if (Platform.OS === "android") {
    return !!(location as any).mocked;
  }
  return (location.coords.accuracy ?? 0) > 500;
}

// ─── WiFi ───────────────────────────────────────────────────────

export async function getCurrentWifi(): Promise<WifiInfo | null> {
  try {
    return null;
  } catch {
    return null;
  }
}

// ─── 设备标识 ─────────────────────────────────────────────────

export function getDeviceId(): string {
  return `${Platform.OS}-${Platform.Version}`;
}
