/**
 * 全局搜索 - Stack 布局（无系统 header，页面自绘）
 */
import React from 'react';
import { Stack } from 'expo-router';

export default function SearchLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
