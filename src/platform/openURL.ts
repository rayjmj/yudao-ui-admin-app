/**
 * 打开外链抽象：iOS/Android 用 expo-web-browser，鸿蒙用 Linking 或 tpl。
 */
import { Platform, Linking } from 'react-native';

export async function openURL(url: string): Promise<void> {
  if ((Platform.OS as string) === 'harmony') {
    try {
      await Linking.openURL(url);
    } catch {
      // ignore
    }
    return;
  }
  const WebBrowser = await import('expo-web-browser');
  await WebBrowser.openBrowserAsync(url);
}
