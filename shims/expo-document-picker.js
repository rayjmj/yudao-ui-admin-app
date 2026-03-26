/**
 * expo-document-picker shim for HarmonyOS RNOH builds.
 *
 * 直接通过 TurboModuleRegistry 调用自定义的 RNDocumentPicker 原生模块，
 * 不经过 @react-native-oh-tpl/react-native-document-picker 的 JS 层，
 * 避免 JS 侧 invariant / 类型转换等兼容性问题。
 */
var TurboModuleRegistry = require('react-native').TurboModuleRegistry;

var NativeDocPicker = null;
try {
  NativeDocPicker = TurboModuleRegistry.get('RNDocumentPicker');
} catch (_) {
  // TurboModule not available
}

var CANCELED_MSG = 'DOCUMENT_PICKER_CANCELED';

async function getDocumentAsync(options) {
  options = options || {};
  if (!NativeDocPicker) {
    return { canceled: true, assets: null };
  }

  var copyTo = options.copyToCacheDirectory !== false ? 'cachesDirectory' : undefined;

  try {
    var results = await NativeDocPicker.pick({
      type: options.type || [],
      copyTo: copyTo || '',
      allowMultiSelection: false,
    });

    if (!results || !results.length) {
      return { canceled: true, assets: null };
    }

    var r = results[0];
    if (!r || !r.uri) return { canceled: true, assets: null };

    var uri = r.fileCopyUri || r.uri;
    return {
      canceled: false,
      assets: [{
        uri: uri,
        name: r.name || 'file',
        mimeType: r.type || 'application/octet-stream',
        size: r.size || 0,
      }],
    };
  } catch (e) {
    if (e && e.message && e.message.indexOf(CANCELED_MSG) >= 0) {
      return { canceled: true, assets: null };
    }
    throw e;
  }
}

module.exports = {
  getDocumentAsync: getDocumentAsync,
};
