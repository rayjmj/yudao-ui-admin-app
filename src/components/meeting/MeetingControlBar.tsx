import React, { useState, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { getLk } from '@/src/features/meeting/roomUtils';
import { MeetingStyles } from './MeetingStyles';

export function Ctrl({
  icon,
  label,
  active,
  danger,
  onPress,
  disabled,
  badge,
}: {
  icon: string;
  label: string;
  active?: boolean;
  danger?: boolean;
  onPress: () => void;
  disabled?: boolean;
  badge?: number;
}) {
  return (
    <Pressable style={[MeetingStyles.ctrlBtn, disabled && { opacity: 0.4 }]} onPress={onPress} disabled={disabled}>
      <View style={[MeetingStyles.ctrlCircle, active && MeetingStyles.ctrlCircleActive, danger && MeetingStyles.ctrlCircleDanger]}>
        <IconIon name={icon as any} size={24} color={active ? '#333' : '#fff'} />
        {badge != null && badge > 0 && (
          <View style={MeetingStyles.ctrlBadge}>
            <Text style={MeetingStyles.ctrlBadgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={[MeetingStyles.ctrlLabel, active && MeetingStyles.ctrlLabelActive]}>{label}</Text>
    </Pressable>
  );
}

export function QualityDot({ room }: { room: any }) {
  const [q, setQ] = useState<number>(3);
  const lk = getLk();
  useEffect(() => {
    if (!room || !lk) return;
    const handler = (_: unknown, quality: number) => setQ(quality);
    room.on(lk.RoomEvent.ConnectionQualityChanged, handler);
    return () => room.off(lk.RoomEvent.ConnectionQualityChanged, handler);
  }, [room, lk]);
  const color = q >= 3 ? '#4ade80' : q === 2 ? '#facc15' : '#ef4444';
  return <View style={[MeetingStyles.qualityDot, { backgroundColor: color }]} />;
}
