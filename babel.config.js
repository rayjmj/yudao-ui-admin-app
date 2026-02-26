/**
 * Babel 配置（多端兼容）
 *
 * - Expo / iOS / Android：使用 babel-preset-expo（随 expo 包自动安装）。
 * - HarmonyOS（裸 RN 0.72）：babel-preset-expo 不存在，回退到 metro-react-native-babel-preset。
 *
 * 逻辑与 metro.config.js 的 try/catch 保持一致，无需在切换依赖时手动替换此文件。
 */

let presetName;

try {
  require.resolve('babel-preset-expo');
  presetName = 'babel-preset-expo';
} catch {
  presetName = 'module:metro-react-native-babel-preset';
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [presetName],
  };
};
