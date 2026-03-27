/**
 * 本地搜索参数：Expo 用 useLocalSearchParams，鸿蒙用 useRoute().params，保证 1:1 行为。
 */
import { Platform } from 'react-native';

const isHarmony = (Platform as { OS: string }).OS === 'harmony';

export function useAppLocalSearchParams<T = Record<string, string | string[] | undefined>>(): T {
  if (isHarmony) {
    const { useRoute } = require('@react-navigation/native') as { useRoute: () => { params?: Record<string, unknown> } };
    const route = useRoute();
    return (route.params ?? {}) as T;
  }
  const { useLocalSearchParams } = require('expo-router') as { useLocalSearchParams: <U>() => U };
  return useLocalSearchParams<T>();
}
