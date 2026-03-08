/**
 * 焦点效果：Expo 用 expo-router，鸿蒙用 @react-navigation/native，保证同一页面组件在双端行为一致。
 */
import { Platform } from 'react-native';

export function useAppFocusEffect(callback: () => void | (() => void)) {
  if ((Platform.OS as string) === 'harmony') {
    const { useFocusEffect } = require('@react-navigation/native');
    return useFocusEffect(callback);
  }
  const { useFocusEffect } = require('expo-router');
  return useFocusEffect(callback);
}
