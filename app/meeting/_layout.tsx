/**
 * 会议室模块 - Stack 导航（列表 / 我的预约 / 预订页）
 */
import React from 'react';
import { Stack } from 'expo-router';

export default function MeetingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="my" />
      <Stack.Screen name="book/[roomId]" />
    </Stack>
  );
}
