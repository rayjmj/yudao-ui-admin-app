import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { onlineInviteStyles } from '@/src/features/meeting/onlineInviteStyles';

interface OnlineInviteFooterProps {
  selectedCount: number;
  submitting: boolean;
  onConfirm: () => void;
  confirmLabel: string;
  paddingBottom?: number;
}

export function OnlineInviteFooter({
  selectedCount,
  submitting,
  onConfirm,
  confirmLabel,
  paddingBottom,
}: OnlineInviteFooterProps) {
  const disabled = selectedCount === 0 || submitting;
  return (
    <View style={[onlineInviteStyles.footer, paddingBottom != null && { paddingBottom }]}>
      <Pressable
        style={[onlineInviteStyles.confirmBtn, disabled && onlineInviteStyles.confirmBtnDisabled]}
        onPress={onConfirm}
        disabled={disabled}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={onlineInviteStyles.confirmBtnText}>{confirmLabel}</Text>
        )}
      </Pressable>
    </View>
  );
}
