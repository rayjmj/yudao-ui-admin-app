import React from 'react';
import { View, Text } from 'react-native';
import { notifyStyles } from '@/src/features/notify/notifyStyles';

type NotifyEmptyStateProps = {
  label: string;
};

export function NotifyEmptyState({ label }: NotifyEmptyStateProps) {
  return (
    <View style={notifyStyles.centered}>
      <Text style={notifyStyles.emptyText}>{label}</Text>
    </View>
  );
}
