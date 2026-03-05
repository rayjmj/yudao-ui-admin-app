/**
 * expo-image-picker shim for HarmonyOS RNOH builds.
 * 使用 @react-native-oh-tpl/react-native-image-picker 提供相册/相机能力。
 */
let launchImageLibraryFn;
let launchCameraFn;
try {
  const picker = require('@react-native-oh-tpl/react-native-image-picker');
  launchImageLibraryFn = picker.launchImageLibrary;
  launchCameraFn = picker.launchCamera;
} catch {
  launchImageLibraryFn = null;
  launchCameraFn = null;
}

function toExpoAssets(nativeAssets) {
  return (nativeAssets || []).map((a) => ({
    uri: a.uri,
    fileName: a.fileName || a.fileNameBase || a.uri?.split('/').pop() || `image_${Date.now()}.jpg`,
    mimeType: a.type || 'image/jpeg',
    width: a.width,
    height: a.height,
  }));
}

async function launchImageLibraryAsync(options = {}) {
  if (!launchImageLibraryFn) return { canceled: true, assets: null };
  const { mediaTypes = ['images'], quality = 0.8, allowsMultipleSelection, selectionLimit } = options;
  const result = await launchImageLibraryFn({
    mediaType: mediaTypes?.[0] === 'images' ? 'photo' : mediaTypes?.[0] || 'photo',
    quality: quality ?? 0.8,
    selectionLimit: selectionLimit ?? (allowsMultipleSelection ? 9 : 1),
  });
  if (result.didCancel || result.errorCode) {
    return { canceled: true, assets: null };
  }
  return { canceled: false, assets: toExpoAssets(result.assets) };
}

async function launchCameraAsync(options = {}) {
  if (!launchCameraFn) return { canceled: true, assets: null };
  const { quality = 0.8 } = options;
  const result = await launchCameraFn({
    mediaType: 'photo',
    quality: quality ?? 0.8,
  });
  if (result.didCancel || result.errorCode) {
    return { canceled: true, assets: null };
  }
  const a = result.assets?.[0];
  if (!a) return { canceled: true, assets: null };
  return { canceled: false, assets: toExpoAssets([a]) };
}

async function requestMediaLibraryPermissionsAsync() {
  // Harmony 系统在打开相册时会自动处理权限
  return { status: 'granted', granted: true };
}

async function requestCameraPermissionsAsync() {
  // Harmony 系统在打开相机时会自动处理权限
  return { status: 'granted', granted: true };
}

const MediaTypeOptions = { All: 'All', Images: 'Images', Videos: 'Videos' };
const UIImagePickerPresentationStyle = { FULL_SCREEN: 0 };

module.exports = {
  launchImageLibraryAsync,
  launchCameraAsync,
  requestMediaLibraryPermissionsAsync,
  requestCameraPermissionsAsync,
  MediaTypeOptions,
  UIImagePickerPresentationStyle,
};
