/**
 * expo-location shim for HarmonyOS RNOH builds.
 *
 * 鸿蒙端权限由系统在调用 geolocation API 时自动弹窗（前提：module.json5 已声明权限）。
 * PermissionsAndroid 是 Android 专属，鸿蒙不可用，此处跳过。
 */

const Accuracy = {
  Lowest: 1,
  Low: 2,
  Balanced: 3,
  High: 4,
  Highest: 5,
  BestForNavigation: 6,
};

async function requestForegroundPermissionsAsync() {
  // 鸿蒙端：module.json5 声明了 APPROXIMATELY_LOCATION + LOCATION，
  // 系统会在首次调用 geolocation API 时自动弹授权框。
  // 这里先尝试获取一次位置来触发系统权限弹窗。
  try {
    await new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('Geolocation not available'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        () => resolve(true),
        (err) => reject(err),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      );
    });
    return { status: 'granted', granted: true };
  } catch (e) {
    // PERMISSION_DENIED (code 1) 表示用户拒绝了
    if (e && e.code === 1) {
      return { status: 'denied', granted: false };
    }
    // 鸿蒙 Hermes 没有 navigator.geolocation，属于预期情况，静默返回
    return { status: 'granted', granted: true };
  }
}

function getCurrentPositionAsync(options) {
  var highAccuracy =
    options && options.accuracy != null ? options.accuracy >= Accuracy.High : true;
  return new Promise(function (resolve, reject) {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation not available'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        resolve({
          coords: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            altitude: pos.coords.altitude || 0,
            accuracy: pos.coords.accuracy || 0,
            altitudeAccuracy: pos.coords.altitudeAccuracy || 0,
            heading: pos.coords.heading || 0,
            speed: pos.coords.speed || 0,
          },
          timestamp: pos.timestamp || Date.now(),
        });
      },
      function (err) {
        reject(err);
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout: 15000,
        maximumAge: 5000,
      },
    );
  });
}

async function getLastKnownPositionAsync() {
  try {
    return await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
  } catch (_e) {
    return null;
  }
}

async function reverseGeocodeAsync(_location) {
  return [];
}

module.exports = {
  requestForegroundPermissionsAsync,
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  reverseGeocodeAsync,
  Accuracy,
};
