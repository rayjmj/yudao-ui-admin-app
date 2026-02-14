#!/usr/bin/env node
/**
 * Postinstall: 为 react-native-aliyun-push 写入 react-native.config.js，
 * 仅 Android 链接；iOS 使用 Expo Push，且该库的 iOS 框架仅含真机构建会导致模拟器链接失败。
 * 每次 npm install 后自动执行，替代原 patch 文件。
 */
const path = require('path');
const fs = require('fs');

const relPath = path.join('node_modules', 'react-native-aliyun-push', 'react-native.config.js');
const filePath = path.join(__dirname, '..', relPath);
const dir = path.dirname(filePath);

if (!fs.existsSync(dir)) {
  process.exit(0);
}

const content = `/**
 * 仅 Android 链接；iOS 使用 Expo Push，且该库的 iOS 框架仅含真机构建会导致模拟器链接失败
 */
module.exports = {
  dependency: {
    platforms: {
      ios: null,
      android: {},
    },
  },
};
`;

fs.writeFileSync(filePath, content, 'utf8');
console.log('[fix-react-native-aliyun-push] Written react-native.config.js.');
