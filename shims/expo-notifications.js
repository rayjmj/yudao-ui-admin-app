/**
 * expo-notifications shim for HarmonyOS RNOH builds.
 */
function noop() {}

module.exports = {
  setNotificationHandler: noop,
  getPermissionsAsync: async () => ({ status: 'denied', granted: false }),
  requestPermissionsAsync: async () => ({ status: 'denied', granted: false }),
  getExpoPushTokenAsync: async () => ({ data: '' }),
  scheduleNotificationAsync: async () => '',
  addNotificationReceivedListener: () => ({ remove: noop }),
  addNotificationResponseReceivedListener: () => ({ remove: noop }),
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: async () => null,
};
