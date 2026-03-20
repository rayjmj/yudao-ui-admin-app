/**
 * 鸿蒙专用 Babel（install-harmony-deps 在无 babel.config.js 时复制）。
 * 仅 @/* 别名；react-native/Libraries 由 metro.config.js 解析。
 */
const path = require('path');

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['module:metro-react-native-babel-preset'],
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
