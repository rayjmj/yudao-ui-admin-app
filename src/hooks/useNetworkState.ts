/**
 * Network state hook using @react-native-community/netinfo
 * Provides isOnline status and offline detection for the app
 */
import { useEffect, useRef, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

export function useNetworkState() {
  // “宁可少报也不要误报”：默认认为在线，只有明确离线才切换为 false
  const [isOnline, setIsOnline] = useState(true);
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearOfflineTimer = () => {
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = null;
      }
    };

    const applyState = (state: NetInfoState) => {
      // isInternetReachable 更接近“真实可用网络”，但可能为 null（未知）
      const reachable = state.isInternetReachable;
      const connected = state.isConnected;

      const definitelyOffline = reachable === false || connected === false;
      const definitelyOnline = reachable === true;

      if (definitelyOnline) {
        clearOfflineTimer();
        setIsOnline(true);
        return;
      }

      // 对“离线”做延迟确认，避免切网/弱网导致误报闪烁
      if (definitelyOffline) {
        if (offlineTimerRef.current) return;
        offlineTimerRef.current = setTimeout(() => {
          offlineTimerRef.current = null;
          setIsOnline(false);
        }, 1200);
        return;
      }

      // reachable/connected 都不明确时，保持现状（不主动报离线）
      clearOfflineTimer();
    };

    NetInfo.fetch().then(applyState).catch(() => {});
    const unsub = NetInfo.addEventListener(applyState);
    return () => {
      clearOfflineTimer();
      unsub();
    };
  }, []);

  return { isOnline };
}
