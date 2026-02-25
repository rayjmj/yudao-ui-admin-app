/**
 * @expo/config-plugins shim for HarmonyOS RNOH builds.
 */
function noop() { return arguments[0]; }

module.exports = {
  withPodfile: noop,
  withProjectBuildGradle: noop,
  withDangerousMod: noop,
  withInfoPlist: noop,
  withAndroidManifest: noop,
};
module.exports.build = { utils: { generateCode: { mergeContents: noop } } };
