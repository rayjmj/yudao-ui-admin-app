/**
 * React Native CLI 配置
 *
 * 注册 harmony 平台，使 `npx react-native bundle --platform harmony` 通过 CLI 校验。
 * 此文件仅被 react-native CLI 使用，不影响 Expo (iOS/Android) 构建。
 *
 * 【重要】不要为 harmony 配置 `npmPackageName`：
 * RN CLI 会为带 `npmPackageName` 的「树外平台」注入 `reactNativePlatformResolver`，
 * 会把任意 `react-native/Libraries/...` 重写到 `@react-native-oh/react-native-harmony/Libraries/...`，
 * 而大量 RN 内核文件（如 ActivityIndicator）只存在于 `react-native` 包内，导致 Metro 必然报
 * Unable to resolve module。
 *
 * 将 `react-native` 指到鸿蒙实现由 `@react-native-oh/react-native-harmony/metro.config` 的
 * `resolveRequest`（经根目录 metro.config.js 包装）处理：`react-native` 包名 → harmony，
 * `react-native/Libraries/*` → 仍按 `ios` 等平台后缀从 **react-native** 包解析。
 */
module.exports = {
  platforms: {
    harmony: {
      // CLI 要求每个已注册平台具备 projectConfig / dependencyConfig（与 ios/android 一致）
      projectConfig: () => null,
      dependencyConfig: () => null,
    },
  },
};
