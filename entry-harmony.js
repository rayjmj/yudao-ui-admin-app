/**
 * 鸿蒙 RNOH 入口：裸 RN，不依赖 Expo。
 * 仅当 package.json 的 main 指向本文件时使用（即使用 package.harmony.json 安装后）。
 */
import { AppRegistry } from 'react-native';
import App from './App.harmony';
const appName = require('./app.json').expo?.name || 'yudao-ui-admin-app';
AppRegistry.registerComponent(appName, () => App);
