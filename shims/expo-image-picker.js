/**
 * expo-image-picker shim for HarmonyOS RNOH builds.
 */
async function launchImageLibraryAsync() {
  return { canceled: true, assets: null };
}
async function launchCameraAsync() {
  return { canceled: true, assets: null };
}
async function requestMediaLibraryPermissionsAsync() {
  return { status: 'denied', granted: false };
}
async function requestCameraPermissionsAsync() {
  return { status: 'denied', granted: false };
}

const MediaTypeOptions = { All: 'All', Images: 'Images', Videos: 'Videos' };

module.exports = {
  launchImageLibraryAsync,
  launchCameraAsync,
  requestMediaLibraryPermissionsAsync,
  requestCameraPermissionsAsync,
  MediaTypeOptions,
};
