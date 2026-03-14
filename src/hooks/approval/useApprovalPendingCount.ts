import { useCallback, useState } from 'react';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { getTaskTodoPage } from '@/src/services/bpm/task';

export function useApprovalPendingCount(): [number, (n: number) => void] {
  const [pendingCount, setPendingCount] = useState(0);

  const refresh = useCallback(() => {
    let cancelled = false;
    getTaskTodoPage({ pageNo: 1, pageSize: 1 })
      .then((res) => {
        if (!cancelled) setPendingCount(res?.total ?? 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useAppFocusEffect(refresh);

  return [pendingCount, setPendingCount];
}
