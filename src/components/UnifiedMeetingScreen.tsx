/**
 * 统一会议入口
 * 鸿蒙端使用混合方案（隐藏 WebView + RN 原生控制 UI）
 * iOS/Android 使用 LiveKit RN SDK
 */
import React from 'react';
import { HybridMeetingScreen } from './HybridMeetingScreen';

export function UnifiedMeetingScreen() {
  return <HybridMeetingScreen />;
}
