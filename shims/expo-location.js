/**
 * expo-location shim for HarmonyOS RNOH builds.
 */
async function requestForegroundPermissionsAsync() {
  return { status: 'denied', granted: false };
}
async function getCurrentPositionAsync() {
  return { coords: { latitude: 0, longitude: 0, altitude: 0, accuracy: 0 } };
}
async function getLastKnownPositionAsync() {
  return null;
}

const Accuracy = { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 5, BestForNavigation: 6 };

module.exports = {
  requestForegroundPermissionsAsync,
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  Accuracy,
};
