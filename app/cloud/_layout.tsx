/**
 * 企业云盘 - 独立 Stack 页（不占底部 tab）
 * 与打卡/申请一致：不显示系统 header，由页面内自绘导航栏，避免白圈等问题
 */
import React from 'react';
import { Stack } from 'expo-router';

export default function CloudLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
