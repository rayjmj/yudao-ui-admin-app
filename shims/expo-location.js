/**
 * expo-location shim for HarmonyOS RNOH builds.
 *
 * Directly accesses the RNCGeolocation TurboModule/NativeModule
 * registered by @react-native-oh-tpl/geolocation, bypassing the
 * library's .native/.web resolution which may fail on Harmony.
 *
 * Permissions: module.json5 must declare ohos.permission.APPROXIMATELY_LOCATION
 * and ohos.permission.LOCATION.
 */

var NativeModules = require('react-native').NativeModules;
var NativeEventEmitter = require('react-native').NativeEventEmitter;

// Resolve native module: TurboModule first, then NativeModules fallback
var RNCGeolocation = null;
try {
  if (global.__turboModuleProxy) {
    RNCGeolocation = global.__turboModuleProxy('RNCGeolocation');
  }
} catch (_) {}
if (!RNCGeolocation) {
  RNCGeolocation = NativeModules ? NativeModules.RNCGeolocation : null;
}

var Accuracy = {
  Lowest: 1,
  Low: 2,
  Balanced: 3,
  High: 4,
  Highest: 5,
  BestForNavigation: 6,
};

var subscriptions = [];
var watchId = 0;
var eventEmitter = null;

function getEmitter() {
  if (!eventEmitter && RNCGeolocation) {
    try { eventEmitter = new NativeEventEmitter(RNCGeolocation); } catch (_) {}
  }
  return eventEmitter;
}

async function requestForegroundPermissionsAsync() {
  if (!RNCGeolocation) {
    return { status: 'undetermined', granted: false };
  }
  return new Promise(function (resolve) {
    try {
      RNCGeolocation.requestAuthorization(
        function () { resolve({ status: 'granted', granted: true }); },
        function (err) {
          // PERMISSION_DENIED
          if (err && (err.code === 1 || err.PERMISSION_DENIED === 1)) {
            resolve({ status: 'denied', granted: false });
          } else {
            // Other error (timeout, unavailable) — permission might still be OK
            resolve({ status: 'granted', granted: true });
          }
        },
      );
    } catch (_e) {
      // requestAuthorization may not exist on this platform version
      resolve({ status: 'granted', granted: true });
    }
  });
}

function getCurrentPositionAsync(options) {
  var highAccuracy =
    options && options.accuracy != null ? options.accuracy >= Accuracy.High : true;

  if (!RNCGeolocation) {
    return Promise.reject(new Error('Geolocation native module not available'));
  }

  return new Promise(function (resolve, reject) {
    var settled = false;
    var timer = setTimeout(function () {
      if (!settled) {
        settled = true;
        reject(new Error('Geolocation request timed out'));
      }
    }, 20000);

    try {
      // Native module signature: getCurrentPosition(options, success, error)
      RNCGeolocation.getCurrentPosition(
        {
          enableHighAccuracy: highAccuracy,
          timeout: 15000,
          maximumAge: 5000,
        },
        function (pos) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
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
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err || new Error('Position unavailable'));
        },
      );
    } catch (e) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(e);
      }
    }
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
  requestForegroundPermissionsAsync: requestForegroundPermissionsAsync,
  getCurrentPositionAsync: getCurrentPositionAsync,
  getLastKnownPositionAsync: getLastKnownPositionAsync,
  reverseGeocodeAsync: reverseGeocodeAsync,
  Accuracy: Accuracy,
};
