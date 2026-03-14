import React from 'react';
import { View, Text } from 'react-native';
import type { MeetingTranscriptionResp } from '@/src/services/meeting/online';
import { MeetingStyles } from './MeetingStyles';

interface SubtitleBarProps {
  transcriptions: MeetingTranscriptionResp[];
  bottom: number;
}

export function SubtitleBar({ transcriptions, bottom }: SubtitleBarProps) {
  if (transcriptions.length === 0) return null;
  return (
    <View style={[MeetingStyles.subtitleBar, { bottom }]}>
      {transcriptions.slice(-3).map((tr) => (
        <View key={tr.id} style={MeetingStyles.subtitleRow}>
          <Text style={MeetingStyles.subtitleSpeaker}>{tr.speakerName || '?'}:</Text>
          <Text style={MeetingStyles.subtitleText}>{tr.textMainLang || tr.textOriginal}</Text>
        </View>
      ))}
    </View>
  );
}
