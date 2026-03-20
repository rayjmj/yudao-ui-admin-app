/**
 * React Native CLI 配置
 *
 * 注册 harmony 平台，使 `npx react-native bundle --platform harmony` 通过 CLI 校验。
 * 此文件仅被 react-native CLI 使用，不影响 Expo (iOS/Android) 构建。
 */
module.exports = {
  platforms: {
    harmony: {
      npmPackageName: '@react-native-oh/react-native-harmony',
    },
  },
};
