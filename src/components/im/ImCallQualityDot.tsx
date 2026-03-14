import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { getLk } from '@/src/features/im/callUtils';
import { imCallStyles } from './ImCallStyles';

interface ImCallQualityDotProps {
  room: any;
}

export function ImCallQualityDot({ room }: ImCallQualityDotProps) {
  const [q, setQ] = useState<number>(3);
  const lk = getLk();
  useEffect(() => {
    if (!room || !lk) return;
    const handler = (_: unknown, quality: number) => setQ(quality);
    room.on(lk.RoomEvent.ConnectionQualityChanged, handler);
    return () => {
      room.off(lk.RoomEvent.ConnectionQualityChanged, handler);
    };
  }, [room, lk]);
  const color = q >= 3 ? '#4ade80' : q === 2 ? '#facc15' : '#ef4444';
  return <View style={[imCallStyles.qualityDot, { backgroundColor: color }]} />;
}
