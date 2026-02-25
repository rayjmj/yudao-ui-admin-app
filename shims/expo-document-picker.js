/**
 * expo-document-picker shim for HarmonyOS RNOH builds.
 */
async function getDocumentAsync() {
  return { type: 'cancel' };
}

module.exports = {
  getDocumentAsync,
};
