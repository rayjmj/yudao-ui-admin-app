/**
 * expo-font shim for HarmonyOS RNOH builds.
 * 返回 [true, null] 使 useFonts 不阻塞；图标字体需通过鸿蒙原生 font.registerFont 加载。
 */
function useFonts() {
  return [true, null];
}

module.exports = {
  useFonts,
  loadAsync: async () => {},
  isLoaded: () => true,
};
