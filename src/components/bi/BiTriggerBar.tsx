/**
 * BI 报表选择触发条
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import { TRIGGER_TEXT_COLOR } from '@/src/features/bi/biConstants';
import { biStyles } from '@/src/features/bi/biStyles';

export interface BiTriggerBarProps {
  triggerLabel: string;
  hasSelection: boolean;
  onPress: () => void;
}

export function BiTriggerBar({ triggerLabel, hasSelection, onPress }: BiTriggerBarProps) {
  return (
    <View style={biStyles.triggerBar}>
      <Pressable
        style={biStyles.triggerCapsule}
        onPress={onPress}
        android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
      >
        <Text
          style={[biStyles.triggerText, !hasSelection && biStyles.triggerPlaceholder]}
          numberOfLines={1}
        >
          {triggerLabel}
        </Text>
        <IconFA
          name="angle-down"
          size={12}
          color={!hasSelection ? TRIGGER_TEXT_COLOR : Theme.textPrimary}
          style={biStyles.triggerArrow}
        />
      </Pressable>
    </View>
  );
}
