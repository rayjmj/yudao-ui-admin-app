/**
 * 状态栏抽象：iOS/Android 用 expo-status-bar，鸿蒙不渲染（避免依赖）。
 */
import React from 'react';
import { Platform } from 'react-native';

type StatusBarStyle = 'auto' | 'inverted' | 'light' | 'dark';

type StatusBarProps = {
  style?: StatusBarStyle;
};

function StatusBarExpo(props: StatusBarProps) {
  const { StatusBar: ExpoStatusBar } = require('expo-status-bar');
  return <ExpoStatusBar {...props} />;
}

export function StatusBar(props: StatusBarProps) {
  if ((Platform.OS as string) === 'harmony') return null;
  return <StatusBarExpo {...props} />;
}
