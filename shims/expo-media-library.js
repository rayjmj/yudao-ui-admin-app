/**
 * expo-media-library shim for HarmonyOS RNOH builds.
 *
 * 鸿蒙端通过自定义 TurboModule (RNMediaLibrary) 调用
 * @ohos.file.photoAccessHelper 将图片/视频保存到系统相册。
 *
 * 因 RNOH ArkTSTurboModule 桥接不支持 async 返回值，
 * 采用"同步调用 + DeviceEvent 回调"模式。
 */
var RN = require('react-native');
var TurboModuleRegistry = RN.TurboModuleRegistry;
var DeviceEventEmitter = RN.DeviceEventEmitter;

var NativeMediaLibrary = null;
try {
  NativeMediaLibrary = TurboModuleRegistry.get('RNMediaLibrary');
} catch (_) {
  // TurboModule not available
}

/**
 * 等待原生端事件回调的 Promise 包装
 */
function waitForSaveResult() {
  return new Promise(function (resolve, reject) {
    var settled = false;
    var subscription = DeviceEventEmitter.addListener('MediaLibrarySaveResult', function (result) {
      if (settled) return;
      settled = true;
      subscription.remove();
      clearTimeout(timeout);
      if (result && result.success) {
        resolve(result);
      } else {
        var errorMsg = (result && result.error) || '保存到相册失败';
        reject(new Error(errorMsg));
      }
    });

    var timeout = setTimeout(function () {
      if (settled) return;
      settled = true;
      subscription.remove();
      reject(new Error('保存到相册超时'));
    }, 60000);
  });
}

async function requestPermissionsAsync() {
  return { status: 'granted', granted: true, canAskAgain: true, expires: 'never' };
}

async function getPermissionsAsync() {
  return { status: 'granted', granted: true, canAskAgain: true, expires: 'never' };
}

/**
 * createAssetAsync - 将本地文件保存到系统相册。
 */
async function createAssetAsync(localUri) {
  if (!NativeMediaLibrary) {
    throw new Error('鸿蒙端 MediaLibrary 原生模块未加载，请重新编译原生端');
  }

  var ext = '';
  var dotIdx = localUri.lastIndexOf('.');
  if (dotIdx >= 0) {
    ext = localUri.substring(dotIdx + 1).toLowerCase();
  }
  var videoExts = ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'flv', 'webm', '3gp'];
  var mediaType = videoExts.indexOf(ext) >= 0 ? 'video' : 'photo';

  var promise = waitForSaveResult();
  NativeMediaLibrary.saveToAlbum(localUri, mediaType);
  var result = await promise;

  return {
    id: Date.now().toString(),
    uri: result.uri || localUri,
    filename: localUri.split('/').pop() || 'file',
  };
}

/**
 * saveUrlToAlbumAsync - 从 URL 直接下载并保存到相册（全原生，无 JS 数据中转）
 */
async function saveUrlToAlbumAsync(url, authorization, tenantId, fileName) {
  if (!NativeMediaLibrary || !NativeMediaLibrary.saveUrlToAlbum) {
    throw new Error('saveUrlToAlbum not available');
  }
  var promise = waitForSaveResult();
  NativeMediaLibrary.saveUrlToAlbum(url, authorization, tenantId, fileName);
  var result = await promise;
  return {
    id: Date.now().toString(),
    uri: result.uri || '',
    filename: fileName,
  };
}

function saveToLibraryAsync(localUri) {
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
  return { remove: function() {} };
}

function removeAllListeners() {}

module.exports = {
  requestPermissionsAsync: requestPermissionsAsync,
  getPermissionsAsync: getPermissionsAsync,
  createAssetAsync: createAssetAsync,
  saveUrlToAlbumAsync: saveUrlToAlbumAsync,
  saveToLibraryAsync: saveToLibraryAsync,
  getAssetsAsync: getAssetsAsync,
  getAlbumsAsync: getAlbumsAsync,
  getAlbumAsync: getAlbumAsync,
  addListener: addListener,
  removeAllListeners: removeAllListeners,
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
