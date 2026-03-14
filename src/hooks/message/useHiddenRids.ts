/**
 * 隐藏会话状态与自动取消隐藏逻辑
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setHiddenRoomIds } from '@/src/services/im/rocketChat';
import { IM_HIDDEN_RIDS_KEY } from '@/src/features/message/messageConstants';
import { extractLastMessagePreview } from '@/src/features/message/messageUtils';
import type { RcSubscription } from '@/src/services/im/rocketChat';

export function useHiddenRids(t: (key: string) => string) {
  const [hiddenRids, setHiddenRids] = useState<Set<string>>(new Set());
  const hiddenRidsLoaded = useRef(false);

  const shouldUnhide = useCallback(
    (sub: RcSubscription): boolean => {
      const unread = sub.unread ?? 0;
      if (unread > 0) return true;
      const lm = sub.lastMessage as Record<string, unknown> | undefined;
      const preview = extractLastMessagePreview(lm, t);
      return !!preview && preview.trim().length > 0;
    },
    [t]
  );

  const unhideRoomsWithContent = useCallback(
    (subs: RcSubscription[]) => {
      if (!hiddenRidsLoaded.current) return;
      const unhideSet = new Set<string>();
      subs.forEach((s) => {
        if (shouldUnhide(s) && hiddenRids.has(s.rid)) unhideSet.add(s.rid);
      });
      if (unhideSet.size === 0) return;
      setHiddenRids((prev) => {
        let changed = false;
        const next = new Set(prev);
        unhideSet.forEach((rid) => {
          if (next.delete(rid)) changed = true;
        });
        if (changed) {
          const arr = [...next];
          AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify(arr)).catch(() => {});
          setHiddenRoomIds(arr).catch(() => {});
        }
        return changed ? next : prev;
      });
    },
    [hiddenRids, shouldUnhide]
  );

  useEffect(() => {
    AsyncStorage.getItem(IM_HIDDEN_RIDS_KEY)
      .then((raw) => {
        if (raw) {
          try {
            const arr = JSON.parse(raw) as string[];
            if (Array.isArray(arr)) setHiddenRids(new Set(arr));
          } catch {
            // ignore
          }
        }
        hiddenRidsLoaded.current = true;
      })
      .catch(() => {
        hiddenRidsLoaded.current = true;
      });
  }, []);

  useEffect(() => {
    if (!hiddenRidsLoaded.current) return;
    AsyncStorage.setItem(IM_HIDDEN_RIDS_KEY, JSON.stringify([...hiddenRids]));
  }, [hiddenRids]);

  return {
    hiddenRids,
    setHiddenRids,
    hiddenRidsLoaded,
    unhideRoomsWithContent,
  };
}
