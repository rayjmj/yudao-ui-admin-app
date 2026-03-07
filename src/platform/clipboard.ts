/**
 * 剪贴板抽象：
 * - iOS/Android：使用 expo-clipboard
 * - 鸿蒙：使用 expo-clipboard（Metro 重定向到 shims/expo-clipboard.js）。不加载 @react-native-oh-tpl/clipboard，
 *   因其依赖 RNCClipboard 原生模块，若未在 PackageProvider 注册会报错 "RNCClipboard could not be found"。
 *   shim 为占位实现：不崩溃，但复制不实际写入系统剪贴板。需在鸿蒙原生侧注册 ClipboardPackage 后方可使用 TPL。
 */
import { Platform } from 'react-native';

export async function setStringAsync(text: string): Promise<void> {
  if ((Platform as { OS: string }).OS === 'harmony') {
    const Shim = require('expo-clipboard');
    await Shim.setStringAsync(text);
    return;
  }
  try {
    const Clipboard = require('expo-clipboard');
    await Clipboard.setStringAsync(text);
  } catch (e) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[clipboard] setStringAsync failed:', e);
    }
    throw new Error('复制失败');
  }
}
