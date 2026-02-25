/**
 * expo-web-browser shim for HarmonyOS RNOH builds.
 */
module.exports = {
  openBrowserAsync: async () => ({ type: 'cancel' }),
  dismissBrowser: async () => {},
  openAuthSessionAsync: async () => ({ type: 'cancel' }),
};
