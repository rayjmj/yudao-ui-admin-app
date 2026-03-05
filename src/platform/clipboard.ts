/**
 * 剪贴板抽象：iOS/Android 用 expo-clipboard，鸿蒙用 tpl 或占位。
 * 使用静态 import 避免 Metro 动态加载失败（unknown module）。
 */
import { Platform } from 'react-native';
import * as ExpoClipboard from 'expo-clipboard';

export async function setStringAsync(text: string): Promise<void> {
  if (Platform.OS === 'harmony') {
    try {
      const Clipboard = require('@react-native-oh-tpl/clipboard').default;
      if (Clipboard?.setString) {
        Clipboard.setString(text);
      }
    } catch {
      // 鸿蒙 tpl 未安装或 API 不同时静默忽略
    }
    return;
  }
  try {
    await ExpoClipboard.setStringAsync(text);
  } catch (e) {
    if (__DEV__) {
      console.warn('[clipboard] setStringAsync failed:', e);
    }
    throw new Error('复制失败');
  }
}
