#!/usr/bin/env node
/**
 * Postinstall: 直接修改 react-native-webview 的 Kotlin 文件，避免 nullable 导致编译失败。
 * 每次 npm install 后自动执行，无需维护 patch 文件。
 */
const path = require('path');
const fs = require('fs');

const relPath = path.join(
  'node_modules',
  'react-native-webview',
  'android',
  'src',
  'main',
  'java',
  'com',
  'reactnativecommunity',
  'webview',
  'RNCWebViewManagerImpl.kt'
);
const filePath = path.join(__dirname, '..', relPath);

if (!fs.existsSync(filePath)) {
  // 未安装 react-native-webview 或路径变化时静默退出
  process.exit(0);
}

const original = 'webView.loadUrl(args.getString(0))';
const fixed = 'webView.loadUrl(args.getString(0) ?: "")';

let content = fs.readFileSync(filePath, 'utf8');
if (content.includes(original)) {
  content = content.replace(original, fixed);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[fix-react-native-webview] Applied Kotlin fix.');
} else if (content.includes(fixed)) {
  // 已修复过，跳过
} else {
  console.warn('[fix-react-native-webview] Pattern not found, skip. File may have changed.');
}
