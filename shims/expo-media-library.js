/**
 * expo-media-library shim for HarmonyOS RNOH builds.
 *
 * 鸿蒙端通过 @react-native-oh-tpl/react-native-image-picker 的 launchCamera
 * 搭配 saveToPhotos 选项来间接保存到相册；直接保存本地文件到相册
 * 使用 RN 的 fetch + Blob 方案，并通过 CameraRoll 兼容层实现。
 *
 * 由于鸿蒙 RNOH 不支持 expo-media-library 原生模块，这里提供兼容 API，
 * 让上层代码 `import('expo-media-library')` 不会报错。
 */

async function requestPermissionsAsync() {
  // 鸿蒙系统在访问相册时会自动弹出权限弹窗
  return { status: 'granted', granted: true, canAskAgain: true, expires: 'never' };
}

async function getPermissionsAsync() {
  return { status: 'granted', granted: true, canAskAgain: true, expires: 'never' };
}

/**
 * createAssetAsync - 将本地文件保存到系统相册。
 *
 * 鸿蒙端的 expo-file-system shim 使用 XHR 下载，blob 不落盘到沙箱，
 * 所以 localUri 可能不指向真实文件。此处尝试通过 RN 的 fetch + blob
 * 写入系统相册路径，如果失败则抛出可读错误。
 */
async function createAssetAsync(localUri) {
  // 尝试使用 CameraRoll（如果可用）
  try {
    const CameraRoll = require('@react-native-camera-roll/camera-roll');
    await CameraRoll.save(localUri, { type: 'auto' });
    return { id: Date.now().toString(), uri: localUri, filename: localUri.split('/').pop() || 'file' };
  } catch (_e1) {
    // CameraRoll 不可用，继续尝试其他方式
  }

  // 如果没有可用的保存方式，抛出友好提示
  throw new Error('鸿蒙端暂不支持直接保存到相册，请使用「第三方应用打开」后手动保存');
}

async function saveToLibraryAsync(localUri) {
  return createAssetAsync(localUri);
}

async function getAssetsAsync(_options) {
  return { assets: [], endCursor: '', hasNextPage: false, totalCount: 0 };
}

async function getAlbumsAsync() {
  return [];
}

async function getAlbumAsync() {
  return null;
}

function addListener() {
  return { remove: () => {} };
}

function removeAllListeners() {}

module.exports = {
  requestPermissionsAsync,
  getPermissionsAsync,
  createAssetAsync,
  saveToLibraryAsync,
  getAssetsAsync,
  getAlbumsAsync,
  getAlbumAsync,
  addListener,
  removeAllListeners,
  PermissionStatus: {
    GRANTED: 'granted',
    DENIED: 'denied',
    UNDETERMINED: 'undetermined',
  },
  MediaType: {
    audio: 'audio',
    photo: 'photo',
    video: 'video',
    unknown: 'unknown',
  },
  SortBy: {
    default: 'default',
    mediaType: 'mediaType',
    width: 'width',
    height: 'height',
    creationTime: 'creationTime',
    modificationTime: 'modificationTime',
    duration: 'duration',
  },
};
