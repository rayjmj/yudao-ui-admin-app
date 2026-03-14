import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imCallStyles } from './ImCallStyles';

interface CtrlProps {
  icon: string;
  label: string;
  active?: boolean;
  danger?: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function ImCallCtrl({
  icon,
  label,
  active,
  danger,
  onPress,
  disabled,
}: CtrlProps) {
  return (
    <Pressable
      style={[imCallStyles.ctrlBtn, disabled && { opacity: 0.4 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <View
        style={[
          imCallStyles.ctrlCircle,
          active && imCallStyles.ctrlCircleActive,
          danger && imCallStyles.ctrlCircleDanger,
        ]}
      >
        <IconIon name={icon as any} size={24} color={active ? '#333' : '#fff'} />
      </View>
      <Text style={[imCallStyles.ctrlLabel, active && imCallStyles.ctrlLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

interface HangUpProps {
  onPress: () => void;
  label: string;
}

export function ImCallHangUp({ onPress, label }: HangUpProps) {
  return (
    <View style={imCallStyles.hangUpRow}>
      <Pressable style={imCallStyles.hangUpBtn} onPress={onPress}>
        <IconIon
          name="call"
          size={30}
          color="#fff"
          style={{ transform: [{ rotate: '135deg' }] }}
        />
      </Pressable>
      <Text style={imCallStyles.hangUpLabel}>{label}</Text>
    </View>
  );
}
