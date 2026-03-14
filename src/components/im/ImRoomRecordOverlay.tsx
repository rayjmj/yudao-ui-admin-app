/**
 * IM 聊天室录音浮层
 */
import React from 'react';
import { View, Text } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { imRoomStyles as s } from '@/src/components/im/ImRoomStyles';

export interface ImRoomRecordOverlayProps {
  recordDurationSec: number;
  t: (key: string) => string;
}

export function ImRoomRecordOverlay({ recordDurationSec, t }: ImRoomRecordOverlayProps) {
  return (
    <View style={s.recordOverlay}>
      <View style={s.recordPanel}>
        <View style={s.recordMicCircle}>
          <IconIon name="mic" size={36} color="#fff" />
        </View>
        <Text style={s.recordTimer}>{recordDurationSec}″</Text>
        <Text style={s.recordHint}>{t('im.recordHint')}</Text>
      </View>
    </View>
  );
}
