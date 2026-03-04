import { useEffect } from 'react';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { hasDataEaseAccess } from '@/src/services/dataease';

/**
 * (tabs) 默认入口：按 BI 访问权限重定向
 */
export default function TabsIndex() {
  const router = useAppRouter();
  useEffect(() => {
    router.replace(hasDataEaseAccess() ? '/(tabs)/bi' : '/(tabs)/message');
  }, [router]);
  return null;
}
