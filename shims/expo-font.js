/**
 * expo-font shim for HarmonyOS RNOH builds.
 */
function useFonts() {
  return [true, null];
}

module.exports = {
  useFonts,
  loadAsync: async () => {},
  isLoaded: () => true,
};
