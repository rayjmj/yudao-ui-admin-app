import { Stack } from 'expo-router';

export default function NotifyLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: '站内信' }} />
    </Stack>
  );
}
