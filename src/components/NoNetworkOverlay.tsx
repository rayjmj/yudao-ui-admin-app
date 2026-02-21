/**
 * 无网络时提示用户，由用户选择是否前往设置
 * - 检测到从有网到无网时弹出确认框，不再自动跳转设置，避免误触或模拟器网络抖动导致突然跳转
 */
import React, { useCallback, useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

const INITIAL_DELAY_MS = 2500;

export function NoNetworkOverlay() {
  const readyRef = useRef(false);
  const openedSettingsRef = useRef(false);
  const lastHadNetworkRef = useRef(true);

  const checkAndAct = useCallback((state: NetInfoState | null) => {
    if (!state) return;
    const hasNetwork = state.isConnected === true && state.isInternetReachable !== false;
    if (hasNetwork) {
      lastHadNetworkRef.current = true;
      openedSettingsRef.current = false;
    } else {
      const wasHavingNetwork = lastHadNetworkRef.current;
      lastHadNetworkRef.current = false;
      if (!readyRef.current) return;
      if (wasHavingNetwork && !openedSettingsRef.current) {
        openedSettingsRef.current = true;
        Alert.alert(
          '无网络连接',
          '当前无网络，是否前往系统设置检查？',
          [
            { text: '取消', style: 'cancel', onPress: () => { openedSettingsRef.current = false; } },
            { text: '去设置', onPress: () => Linking.openSettings() },
          ]
        );
      }
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      readyRef.current = true;
    }, INITIAL_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(checkAndAct);
    NetInfo.fetch().then(checkAndAct);
    return () => unsubscribe();
  }, [checkAndAct]);
  return null;
}
