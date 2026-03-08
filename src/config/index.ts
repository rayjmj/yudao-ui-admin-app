import { Platform } from "react-native";

/**
 * 应用配置（可与 yudao-cloud 后端对接）
 * - iOS 模拟器：localhost 即本机，可直接访问。
 * - Android 模拟器：localhost 指向模拟器自身，需用 10.0.2.2 表示本机，否则会 Network request failed。
 */
const ENV = process.env.EXPO_PUBLIC_ENV || "development";

const rawBaseUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (ENV === "development" ? "http://localhost:48080" : "https://your-api.com");

function getApiBaseUrl(): string {
  let url = rawBaseUrl;
  if (Platform.OS === "android" || (Platform.OS as string) === "harmony") {
    url = url
      .replace(/http:\/\/localhost(:\d+)?/i, "http://10.0.2.2$1")
      .replace(/http:\/\/127\.0\.0\.1(:\d+)?/i, "http://10.0.2.2$1");
  }
  // 与 yudao-cloud 一致：网关/单体均以 /admin-api 为管理端 API 前缀，否则会 401 账号未登录
  if (!url.replace(/\/*$/, "").endsWith("/admin-api")) {
    url = url.replace(/\/*$/, "") + "/admin-api";
  }
  return url;
}

/** 腾讯地图 JavaScript API Key，用于打卡页地图展示（需在 https://lbs.qq.com 申请） */
const TENCENT_MAP_KEY =
  process.env.EXPO_PUBLIC_TENCENT_MAP_KEY ||
  "OB4BZ-D4W3U-B7VVO-4PJWW-6TKDJ-WPB77";

/** 阿里云移动推送（Android 审批/站内信推送，需在 https://emas.console.aliyun.com 获取） */
const ALIYUN_PUSH_APP_KEY = process.env.EXPO_PUBLIC_ALIYUN_PUSH_APP_KEY || "";
const ALIYUN_PUSH_APP_SECRET = process.env.EXPO_PUBLIC_ALIYUN_PUSH_APP_SECRET || "";

/** Web 端访问地址（用于生成分享链接，未配置时从 API 地址推导） */
const WEB_BASE_URL =
  process.env.EXPO_PUBLIC_WEB_BASE_URL ||
  rawBaseUrl.replace(/\/admin-api\/?$/i, "").replace(/\/+$/, "") ||
  "https://your-domain.com";

export const config = {
  /** 后端 API 根地址（含 /admin-api，与 Web 端 VITE_BASE_URL+VITE_API_URL 一致） */
  get API_BASE_URL() {
    return getApiBaseUrl();
  },
  /** 应用名称 */
  APP_NAME: "芋道 App",
  /** 环境 */
  ENV,
  /** 腾讯地图 Key（为空则打卡页使用系统地图） */
  TENCENT_MAP_KEY: TENCENT_MAP_KEY || "",
  /** 阿里云推送 AppKey（Android，为空则不上报 DeviceId） */
  ALIYUN_PUSH_APP_KEY,
  /** 阿里云推送 AppSecret（Android） */
  ALIYUN_PUSH_APP_SECRET,
  /** Web 端访问地址（用于生成云盘分享链接） */
  WEB_BASE_URL,
} as const;
