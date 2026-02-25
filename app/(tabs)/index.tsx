import { useEffect } from 'react';
import { useAppRouter } from '@/src/platform/useAppRouter';

/**
 * (tabs) 默认入口：重定向到消息页
 */
export default function TabsIndex() {
  const router = useAppRouter();
  useEffect(() => {
    router.replace('/(tabs)/message');
  }, [router]);
  return null;
}
