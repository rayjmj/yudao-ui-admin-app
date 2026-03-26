/**
 * expo-image shim for HarmonyOS RNOH builds.
 * 鸿蒙端不支持 expo-image，提供空模块避免 require 失败。
 */

module.exports = {
  Image: null,
};
