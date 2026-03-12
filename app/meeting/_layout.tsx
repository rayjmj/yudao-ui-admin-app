/**
 * 会议模块 - Stack 导航
 */
import React from 'react';
import { Stack } from 'expo-router';

export default function MeetingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="my" />
      <Stack.Screen name="book/[roomId]" />
      <Stack.Screen name="online-list" />
      <Stack.Screen name="online-create" />
      <Stack.Screen name="select-participants" />
      <Stack.Screen name="online-detail" />
      <Stack.Screen name="online-invite" />
      <Stack.Screen name="online-room" />
      <Stack.Screen name="online-summary" />
    </Stack>
  );
}
