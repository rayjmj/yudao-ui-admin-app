import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/**
 * (tabs) 默认入口：重定向到工作台（消息模块已移除）
 */
export default function TabsIndex() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/(tabs)/workbench');
  }, [router]);
  return null;
}
