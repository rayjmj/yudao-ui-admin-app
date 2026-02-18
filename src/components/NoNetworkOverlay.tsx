/**
 * 无网络时直接寻求授权：不展示弹窗，iOS/Android 一致行为——直接打开应用设置页
 * - 启动时已通过 triggerNetworkPermissionPrompt 尝试触发 iOS 系统「允许使用数据」弹窗
 * - 检测到无网络时直接打开应用设置页，由用户在系统设置中开启网络
 */
import React, { useCallback, useEffect, useRef } from 'react';
import { Linking } from 'react-native';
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
      // 仅在一次「从有网到无网」时处理，且每轮只打开一次设置；iOS/Android 一致：直接打开应用设置页
      if (wasHavingNetwork && !openedSettingsRef.current) {
        openedSettingsRef.current = true;
        Linking.openSettings();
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
