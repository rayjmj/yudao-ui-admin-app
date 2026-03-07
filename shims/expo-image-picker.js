/**
 * expo-image-picker shim for HarmonyOS RNOH builds.
 * 先检查原生 TurboModule 是否存在，不存在则跳过 require 避免崩溃。
 */
var NativeModules = require('react-native').NativeModules;

var nativeAvailable = false;
try {
  var proxy = global.__turboModuleProxy;
  if (proxy) {
    var mod = proxy('ImagePicker');
    nativeAvailable = mod != null;
  } else {
    nativeAvailable = NativeModules.ImagePicker != null;
  }
} catch (_) {
  nativeAvailable = false;
}

var launchImageLibraryFn = null;
var launchCameraFn = null;

if (nativeAvailable) {
  try {
    var picker = require('@react-native-oh-tpl/react-native-image-picker');
    launchImageLibraryFn = picker.launchImageLibrary;
    launchCameraFn = picker.launchCamera;
  } catch (_) {
    launchImageLibraryFn = null;
    launchCameraFn = null;
  }
}

if (!nativeAvailable) {
  console.log('[expo-image-picker shim] ImagePicker 原生模块不可用，相册/相机功能需要重新构建原生应用');
}

function toExpoAssets(nativeAssets) {
  return (nativeAssets || []).map(function (a) {
    return {
      uri: a.uri,
      fileName: a.fileName || a.fileNameBase || (a.uri ? a.uri.split('/').pop() : 'image_' + Date.now() + '.jpg'),
      mimeType: a.type || 'image/jpeg',
      width: a.width,
      height: a.height,
    };
  });
}

async function launchImageLibraryAsync(options) {
  if (!launchImageLibraryFn) return { canceled: true, assets: null };
  options = options || {};
  var mediaTypes = options.mediaTypes || ['images'];
  var quality = options.quality != null ? options.quality : 0.8;
  var selectionLimit = options.selectionLimit || (options.allowsMultipleSelection ? 9 : 1);
  try {
    var result = await launchImageLibraryFn({
      mediaType: mediaTypes[0] === 'images' ? 'photo' : (mediaTypes[0] || 'photo'),
      quality: quality,
      selectionLimit: selectionLimit,
    });
    if (result.didCancel || result.errorCode) {
      return { canceled: true, assets: null };
    }
    return { canceled: false, assets: toExpoAssets(result.assets) };
  } catch (e) {
    console.log('[expo-image-picker shim] launchImageLibrary error:', e && e.message || e);
    return { canceled: true, assets: null };
  }
}

async function launchCameraAsync(options) {
  if (!launchCameraFn) return { canceled: true, assets: null };
  options = options || {};
  var quality = options.quality != null ? options.quality : 0.8;
  try {
    var result = await launchCameraFn({
      mediaType: 'photo',
      quality: quality,
    });
    if (result.didCancel || result.errorCode) {
      return { canceled: true, assets: null };
    }
    var a = result.assets && result.assets[0];
    if (!a) return { canceled: true, assets: null };
    return { canceled: false, assets: toExpoAssets([a]) };
  } catch (e) {
    console.log('[expo-image-picker shim] launchCamera error:', e && e.message || e);
    return { canceled: true, assets: null };
  }
}

async function requestMediaLibraryPermissionsAsync() {
  return { status: 'granted', granted: true };
}

async function requestCameraPermissionsAsync() {
  return { status: 'granted', granted: true };
}

var MediaTypeOptions = { All: 'All', Images: 'Images', Videos: 'Videos' };
var UIImagePickerPresentationStyle = { FULL_SCREEN: 0 };

module.exports = {
  launchImageLibraryAsync: launchImageLibraryAsync,
  launchCameraAsync: launchCameraAsync,
  requestMediaLibraryPermissionsAsync: requestMediaLibraryPermissionsAsync,
  requestCameraPermissionsAsync: requestCameraPermissionsAsync,
  MediaTypeOptions: MediaTypeOptions,
  UIImagePickerPresentationStyle: UIImagePickerPresentationStyle,
};
