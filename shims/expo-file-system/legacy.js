// HarmonyOS shim for `expo-file-system/legacy`
// 直接复用顶层 `expo-file-system` 的实现，API 足够满足当前项目使用场景。
const fs = require('../expo-file-system.js');

module.exports = fs;

