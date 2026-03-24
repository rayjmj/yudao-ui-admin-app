import { Stack } from 'expo-router';

export default function ImLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="room/[roomId]" />
      <Stack.Screen name="call" />
      <Stack.Screen name="incoming-call" />
      <Stack.Screen name="group-call-invite" />
      <Stack.Screen name="forward" />
      <Stack.Screen name="group/[roomId]" />
      <Stack.Screen name="group/add-members/[roomId]" />
      <Stack.Screen name="search-in-room" />
      <Stack.Screen name="group-search-members" />
      <Stack.Screen name="room-detail" />
      <Stack.Screen name="approval-picker" />
      <Stack.Screen name="cloud-file-picker" />
    </Stack>
  );
}
