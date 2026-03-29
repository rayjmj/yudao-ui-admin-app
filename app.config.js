/**
 * Expo 配置
 * - 考勤打卡：位置、相机、相册权限
 * - 推送：expo-notifications（iOS）、aliyun-react-native-push（Android 官方库）
 */
module.exports = (config) => {
  const basePlugins = config.plugins || [];
  const plugins = [
    ...basePlugins,
    "@react-native-community/datetimepicker",
    [
      "expo-location",
      {
        locationAlwaysAndWhenInUsePermission:
          "需要获取您的位置信息用于考勤打卡",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "需要访问相册用于上传打卡照片",
        cameraPermission: "需要使用相机进行拍照打卡",
      },
    ],
    ["expo-audio"],
    "expo-sqlite",
    // CallKit (iOS) / ConnectionService (Android) — 系统来电 UI
    "@config-plugins/react-native-callkeep",
  ];
  plugins.push("./plugins/withPodfileSources.js");
  plugins.push("./plugins/withAndroidMavenRepositories.js");
  plugins.push("./plugins/withExcludeSimulatorX86.js");

  // Sentry source maps and crash reporting
  if (process.env.SENTRY_AUTH_TOKEN) {
    plugins.push([
      "@sentry/react-native/expo",
      {
        organization: process.env.SENTRY_ORG || "yudao",
        project: process.env.SENTRY_PROJECT || "yudao-app",
      },
    ]);
  }

  // 仅使用 platform-specific scheme 避免 Linking 多 scheme 警告
  // collectManifestSchemes 合并 root + ios/android，设 root 为 undefined 避免重复
  const scheme = "yudaouiadminapp";

  return {
    ...config,
    name: "云效",
    slug: "yudao-ui-admin-app",
    icon: "./assets/images/icon.png",
    splash: {
      backgroundColor: "#ffffff",
    },
    scheme: undefined, // 不设 root scheme，仅用 ios/android.scheme，manifestSchemes 仅一个值
    ios: {
      ...config.ios,
      scheme,
      bundleIdentifier: "com.yudao.uiadmin.app",
      supportsTablet: true,
      associatedDomains: config.ios?.associatedDomains ?? [
        "applinks:your-domain.com",
      ],
      infoPlist: {
        ...config.ios?.infoPlist,
        NSLocationWhenInUseUsageDescription: "需要获取您的位置信息用于考勤打卡",
        NSLocationAlwaysUsageDescription: "需要获取您的位置信息用于考勤打卡",
        NSCameraUsageDescription: "需要使用相机进行拍照打卡",
        NSPhotoLibraryUsageDescription: "需要访问相册用于上传打卡照片",
        NSMicrophoneUsageDescription: "需要使用麦克风进行语音/视频通话",
        // 后台音频：通话/会议切后台时保持音频不被系统杀死
        UIBackgroundModes: ["audio", "voip"],
        // 允许 HTTP（非 HTTPS）资源加载，保证本地开发下 http 音频可以在 iOS 播放
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
        },
      },
    },
    android: {
      ...config.android,
      scheme, // 显式指定首选 scheme，消除 Linking 多 scheme 警告
      package: "com.yudao.uiadmin.app",
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#07c160",
      },
      permissions: [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "CAMERA",
        "RECORD_AUDIO",
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE",
        "ACCESS_WIFI_STATE",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      ],
    },
    plugins,
    extra: {
      ...config.extra,
      apiBaseUrl:
        process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:48080",
    },
  };
};
