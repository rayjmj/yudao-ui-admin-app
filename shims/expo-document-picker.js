/**
 * expo-document-picker shim for HarmonyOS RNOH builds.
 * 使用 @react-native-oh-tpl/react-native-document-picker 提供文件选择能力。
 */
const DocumentPicker = require('@react-native-oh-tpl/react-native-document-picker');

async function getDocumentAsync(options = {}) {
  try {
    const copyToCacheDirectory = options.copyToCacheDirectory !== false;
    const res = await DocumentPicker.pickSingle({
      copyTo: copyToCacheDirectory ? 'cachesDirectory' : undefined,
      type: options.type,
    });
    if (!res || !res.uri) return { canceled: true, assets: null };
    const uri = res.fileCopyUri || res.uri;
    return {
      canceled: false,
      assets: [{
        uri,
        name: res.name || 'file',
        mimeType: res.type || 'application/octet-stream',
        size: res.size,
      }],
    };
  } catch (e) {
    if (DocumentPicker.isCancel && DocumentPicker.isCancel(e)) {
      return { canceled: true, assets: null };
    }
    throw e;
  }
}

module.exports = {
  getDocumentAsync,
};
