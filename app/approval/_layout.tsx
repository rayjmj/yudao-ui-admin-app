import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { ApprovalSelectProvider } from '@/src/contexts/ApprovalSelectContext';

// 发起页不显示任何 Stack 标题栏，避免出现 "create" 和顶部空白
function EmptyHeader() {
  return <View style={{ height: 0 }} />;
}

export default function ApprovalLayout() {
  return (
    <ApprovalSelectProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="[id]" options={{ headerShown: true, title: '审批详情' }} />
        <Stack.Screen
          name="create"
          options={{
            headerShown: true,
            header: EmptyHeader,
            title: '',
            headerBackVisible: false,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen name="select-approvers" options={{ headerShown: true, title: '选择审批人' }} />
      </Stack>
    </ApprovalSelectProvider>
  );
}
