module.exports = (config) => ({
  ...config,
  name: '芋道 App',
  slug: 'yudao-ui-admin-app',
  scheme: 'yudaouiadminapp',
  ios: {
    ...config.ios,
    bundleIdentifier: 'com.yudao.uiadmin.app',
    supportsTablet: true,
    infoPlist: {
      ...config.ios?.infoPlist,
      NSLocationWhenInUseUsageDescription: '需要获取您的位置信息用于考勤打卡',
      NSLocationAlwaysUsageDescription: '需要获取您的位置信息用于考勤打卡',
      NSCameraUsageDescription: '需要使用相机进行拍照打卡',
      NSPhotoLibraryUsageDescription: '需要访问相册用于上传打卡照片',
    },
  },
  android: {
    ...config.android,
    package: 'com.yudao.uiadmin.app',
    adaptiveIcon: {
      ...config.android?.adaptiveIcon,
      backgroundColor: '#07c160',
    },
    permissions: [
      'ACCESS_FINE_LOCATION',
      'ACCESS_COARSE_LOCATION',
      'CAMERA',
      'READ_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
      'ACCESS_WIFI_STATE',
    ],
  },
  plugins: [
    ...(config.plugins || []),
    '@react-native-community/datetimepicker',
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission: '需要获取您的位置信息用于考勤打卡',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: '需要访问相册用于上传打卡照片',
        cameraPermission: '需要使用相机进行拍照打卡',
      },
    ],
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:48080',
  },
});
