/**
 * 公告模块 - Stack 导航（一览 + 详情）
 */
import { Stack } from 'expo-router';

export default function AnnouncementLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
