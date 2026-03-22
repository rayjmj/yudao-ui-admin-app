import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { hasDataEaseAccessByEntryList } from '@/src/services/dataease';

/**
 * (tabs) 默认入口：按 BI 访问权限重定向
 */
export default function TabsIndex() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    hasDataEaseAccessByEntryList().then((canAccess) => {
      if (!cancelled) {
        setTarget(canAccess ? '/(tabs)/bi' : '/(tabs)/message');
      }
    });
    return () => { cancelled = true; };
  }, []);

  if (target) return <Redirect href={target as any} />;
  return null;
}
