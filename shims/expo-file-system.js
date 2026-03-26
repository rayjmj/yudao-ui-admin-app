/**
 * expo-file-system shim for HarmonyOS RNOH builds.
 *
 * 通过 RNMediaLibrary TurboModule 实现：
 * - 获取真实沙箱路径（getAppFilesDir）
 * - 文件存在检查（fileExists）
 * - base64 数据异步写入磁盘（writeBase64ToFile + FileWriteResult 事件）
 *
 * 下载通过 XHR（走 RN 网络层，支持 10.0.2.2），
 * 下载完成后通过 TurboModule 异步将数据持久化到磁盘。
 */
var RN = require('react-native');
var TurboModuleRegistry = RN.TurboModuleRegistry;
var DeviceEventEmitter = RN.DeviceEventEmitter;

var NativeModule = null;
try {
  NativeModule = TurboModuleRegistry.get('RNMediaLibrary');
} catch (_) {}

// 获取真实沙箱路径
var realFilesDir = '';
try {
  if (NativeModule && NativeModule.getAppFilesDir) {
    realFilesDir = NativeModule.getAppFilesDir();
  }
} catch (_) {}

var documentDirectory = realFilesDir ? ('file://' + realFilesDir + '/') : 'file:///data/app/';
var cacheDirectory = 'file:///data/cache/';

/**
 * ArrayBuffer → base64 编码（分块处理，避免巨型数组）
 */
var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function arrayBufferToBase64(buffer) {
  var bytes = new Uint8Array(buffer);
  var len = bytes.length;
  var chunks = [];
  // 每次处理 12288 字节（4096 组 × 3 字节），生成 16384 字符的 base64
  var STEP = 12288;
  for (var start = 0; start < len; start += STEP) {
    var end = start + STEP;
    if (end > len) end = len;
    var s = '';
    for (var i = start; i < end; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < len ? bytes[i + 1] : 0;
      var b2 = i + 2 < len ? bytes[i + 2] : 0;
      s += B64[b0 >> 2]
        + B64[((b0 & 3) << 4) | (b1 >> 4)]
        + (i + 1 < len ? B64[((b1 & 15) << 2) | (b2 >> 6)] : '=')
        + (i + 2 < len ? B64[b2 & 63] : '=');
    }
    chunks.push(s);
  }
  return chunks.join('');
}

/**
 * 等待原生端 FileWriteResult 事件
 */
function waitForWriteResult() {
  return new Promise(function (resolve, reject) {
    var settled = false;
    var subscription = DeviceEventEmitter.addListener('FileWriteResult', function (result) {
      if (settled) return;
      settled = true;
      subscription.remove();
      clearTimeout(timeout);
      if (result && result.ok) {
        resolve(result);
      } else {
        reject(new Error((result && result.error) || '文件写入失败'));
      }
    });
    var timeout = setTimeout(function () {
      if (settled) return;
      settled = true;
      subscription.remove();
      reject(new Error('文件写入超时'));
    }, 60000);
  });
}

function createDownloadResumable(uri, fileUri, options, onProgress) {
  var headers = (options && options.headers) || {};

  return {
    downloadAsync: function () {
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', uri);
        Object.keys(headers).forEach(function (key) {
          xhr.setRequestHeader(key, headers[key]);
        });
        xhr.responseType = 'arraybuffer';
        xhr.onprogress = function (event) {
          if (onProgress && event.lengthComputable) {
            onProgress({
              totalBytesWritten: event.loaded,
              totalBytesExpectedToWrite: event.total,
            });
          }
        };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) {
            // 将下载数据异步写入磁盘
            if (NativeModule && NativeModule.writeBase64ToFile && xhr.response && xhr.response.byteLength > 0) {
              try {
                var base64 = arrayBufferToBase64(xhr.response);
                var realPath = fileUri;
                if (realPath.startsWith('file://')) {
                  realPath = realPath.substring(7);
                }
                // 先注册事件监听，再触发原生调用
                var writePromise = waitForWriteResult();
                NativeModule.writeBase64ToFile(realPath, base64);
                writePromise.then(
                  function () {
                    if (onProgress) {
                      onProgress({ totalBytesWritten: 1, totalBytesExpectedToWrite: 1 });
                    }
                    resolve({ uri: fileUri, status: xhr.status, headers: {}, md5: null });
                  },
                  function (err) {
                    reject(err);
                  }
                );
              } catch (encodeErr) {
                reject(new Error('base64 编码失败: ' + (encodeErr.message || encodeErr)));
              }
            } else {
              // 没有原生模块或空数据，直接返回
              resolve({ uri: fileUri, status: xhr.status, headers: {}, md5: null });
            }
          } else {
            reject(new Error('Download failed: HTTP ' + xhr.status));
          }
        };
        xhr.onerror = function () { reject(new Error('Download network error')); };
        xhr.send();
      });
    },
    pauseAsync: function () { return Promise.resolve(); },
    resumeAsync: function () { return this.downloadAsync(); },
  };
}

function downloadAsync(uri, fileUri, options) {
  var resumable = createDownloadResumable(uri, fileUri, options || {});
  return resumable.downloadAsync();
}

function getInfoAsync(path) {
  if (NativeModule && NativeModule.fileExists) {
    var realPath = path;
    if (realPath.startsWith('file://')) {
      realPath = realPath.substring(7);
    }
    try {
      var exists = NativeModule.fileExists(realPath) === 'true';
      return Promise.resolve({ exists: exists, isDirectory: false, size: 0 });
    } catch (_) {}
  }
  return Promise.resolve({ exists: false, isDirectory: false, size: 0 });
}

function deleteAsync() { return Promise.resolve(); }
function makeDirectoryAsync() { return Promise.resolve(); }
function readAsStringAsync() { return Promise.resolve(''); }

module.exports = {
  documentDirectory: documentDirectory,
  cacheDirectory: cacheDirectory,
  createDownloadResumable: createDownloadResumable,
  downloadAsync: downloadAsync,
  getInfoAsync: getInfoAsync,
  deleteAsync: deleteAsync,
  makeDirectoryAsync: makeDirectoryAsync,
  readAsStringAsync: readAsStringAsync,
};
