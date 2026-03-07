/**
 * expo-file-system shim for HarmonyOS RNOH builds.
 * 提供兼容实现，使用 XMLHttpRequest 进行文件下载（带进度回调）。
 * 文件保存不可用（鸿蒙端需要原生桥接），但下载 + 进度回调可正常工作。
 */
const documentDirectory = 'file:///data/app/';
const cacheDirectory = 'file:///data/cache/';

function createDownloadResumable(uri, fileUri, options, onProgress) {
  const headers = (options && options.headers) || {};
  return {
    downloadAsync() {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', uri);
        Object.keys(headers).forEach((key) => {
          xhr.setRequestHeader(key, headers[key]);
        });
        xhr.responseType = 'blob';
        xhr.onprogress = (event) => {
          if (onProgress && event.lengthComputable) {
            onProgress({
              totalBytesWritten: event.loaded,
              totalBytesExpectedToWrite: event.total,
            });
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            if (onProgress) {
              const size = xhr.response ? xhr.response.size || 0 : 0;
              onProgress({ totalBytesWritten: size, totalBytesExpectedToWrite: size });
            }
            resolve({ uri: fileUri, status: xhr.status, headers: {}, md5: null });
          } else {
            reject(new Error('Download failed: HTTP ' + xhr.status));
          }
        };
        xhr.onerror = () => reject(new Error('Download network error'));
        xhr.send();
      });
    },
    pauseAsync() { return Promise.resolve(); },
    resumeAsync() { return this.downloadAsync(); },
  };
}

async function downloadAsync(uri, fileUri, options) {
  const resumable = createDownloadResumable(uri, fileUri, options || {});
  return resumable.downloadAsync();
}

async function getInfoAsync() {
  return { exists: false, isDirectory: false, size: 0 };
}

async function deleteAsync() {}

async function makeDirectoryAsync() {}

async function readAsStringAsync() {
  return '';
}

module.exports = {
  documentDirectory,
  cacheDirectory,
  createDownloadResumable,
  downloadAsync,
  getInfoAsync,
  deleteAsync,
  makeDirectoryAsync,
  readAsStringAsync,
};
