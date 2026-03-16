/**
 * Network state hook using @react-native-community/netinfo
 * Provides isOnline status and offline detection for the app
 */
import { useEffect, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

export function useNetworkState() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    NetInfo.fetch().then((state: NetInfoState) => {
      setIsOnline(state.isConnected !== false);
    });
    const unsub = NetInfo.addEventListener((state: NetInfoState) => {
      setIsOnline(state.isConnected !== false);
    });
    return () => unsub();
  }, []);

  return { isOnline };
}
