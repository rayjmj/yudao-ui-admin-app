/**
 * 剪贴板抽象：iOS/Android 用 expo-clipboard，鸿蒙用 tpl 或占位。
 */
import { Platform } from 'react-native';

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
  const Clipboard = await import('expo-clipboard');
  await Clipboard.setStringAsync(text);
}
