import { useEffect } from 'react';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { hasDataEaseAccessByEntryList } from '@/src/services/dataease';

/**
 * (tabs) 默认入口：按 BI 访问权限重定向
 */
export default function TabsIndex() {
  const router = useAppRouter();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canAccess = await hasDataEaseAccessByEntryList();
      if (cancelled) return;
      router.replace(canAccess ? '/(tabs)/bi' : '/(tabs)/message');
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);
  return null;
}
