/**
 * expo-clipboard shim for HarmonyOS RNOH builds.
 * 避免加载 @react-native-clipboard/clipboard（依赖 RNCClipboard 原生模块，鸿蒙未注册会报错）。
 * 当前为占位实现：setStringAsync 不实际写入剪贴板，但返回成功避免崩溃。
 */
module.exports = {
  setStringAsync: (text) => Promise.resolve(),
  getStringAsync: () => Promise.resolve(''),
  hasStringAsync: () => Promise.resolve(false),
};
