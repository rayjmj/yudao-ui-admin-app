import { Stack } from 'expo-router';

export default function ApprovalCreateLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        title: '',
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="[definitionId]" options={{ title: '' }} />
    </Stack>
  );
}
