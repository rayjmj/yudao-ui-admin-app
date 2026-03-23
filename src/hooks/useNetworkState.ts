/**
 * Network state hook using @react-native-community/netinfo
 * Provides isOnline status and offline detection for the app
 */
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { useEffect, useRef, useState } from "react";

/** 离线后每隔多久轮询一次网络状态（ms） */
const OFFLINE_POLL_INTERVAL = 3000;

export function useNetworkState() {
  // "宁可少报也不要误报"：默认认为在线，只有明确离线才切换为 false
  const [isOnline, setIsOnline] = useState(true);
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isOnlineRef = useRef(true);

  useEffect(() => {
    const clearOfflineTimer = () => {
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = null;
      }
    };

    const stopPoll = () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };

    const startPoll = () => {
      if (pollTimerRef.current) return;
      pollTimerRef.current = setInterval(() => {
        NetInfo.fetch()
          .then(applyState)
          .catch(() => {});
      }, OFFLINE_POLL_INTERVAL);
    };

    const applyState = (state: NetInfoState) => {
      const connected = state.isConnected;
      const definitelyOffline = connected === false;
      const definitelyOnline = connected === true;

      if (definitelyOnline) {
        clearOfflineTimer();
        stopPoll();
        if (!isOnlineRef.current) {
          isOnlineRef.current = true;
          setIsOnline(true);
        }
        return;
      }

      if (definitelyOffline) {
        if (offlineTimerRef.current) return;
        offlineTimerRef.current = setTimeout(() => {
          offlineTimerRef.current = null;
          isOnlineRef.current = false;
          setIsOnline(false);
          // 离线后启动轮询，加速检测恢复
          startPoll();
        }, 1200);
        return;
      }

      // reachable/connected 都不明确时，保持现状
      clearOfflineTimer();
    };

    NetInfo.fetch()
      .then(applyState)
      .catch(() => {});
    const unsub = NetInfo.addEventListener(applyState);
    return () => {
      clearOfflineTimer();
      stopPoll();
      unsub();
    };
  }, []);

  return { isOnline };
}
