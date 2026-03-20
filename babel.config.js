/**
 * Babel（Expo / 鸿蒙）
 *
 * 鸿蒙侧仅用 module-resolver 对齐 tsconfig 的 `@/*` → 项目根相对路径。
 * 切勿在此映射 `react-native/Libraries`（会破坏 Metro 平台后缀解析，已改由 metro.config.js 统一处理）。
 */
const path = require('path');

let presetName;
try {
  require.resolve('babel-preset-expo');
  presetName = 'babel-preset-expo';
} catch {
  presetName = 'module:metro-react-native-babel-preset';
}

const isExpoStack = presetName === 'babel-preset-expo';

module.exports = function (api) {
  api.cache(true);

  if (isExpoStack) {
    return {
      presets: [presetName],
    };
  }

  return {
    presets: [presetName],
    plugins: [
      [
        'module-resolver',
        {
          root: [path.resolve(__dirname)],
          extensions: ['.tsx', '.ts', '.jsx', '.js', '.json'],
          alias: {
            '^@/(.*)$': './\\1',
          },
        },
      ],
    ],
  };
};
