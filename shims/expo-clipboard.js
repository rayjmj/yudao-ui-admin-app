/**
 * expo-clipboard shim for HarmonyOS RNOH builds.
 */
module.exports = {
  setStringAsync: async () => true,
  getStringAsync: async () => '',
  hasStringAsync: async () => false,
};
