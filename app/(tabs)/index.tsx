import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/**
 * (tabs) 默认入口：重定向到消息页
 */
export default function TabsIndex() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/(tabs)/message');
  }, [router]);
  return null;
}
