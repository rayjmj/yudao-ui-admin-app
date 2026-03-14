import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MeetingStyles } from './MeetingStyles';

export function RecordingBadge() {
  const { t } = useTranslation();
  return (
    <View style={MeetingStyles.recordingBadge}>
      <View style={MeetingStyles.recordingDot} />
      <Text style={MeetingStyles.recordingText}>{t('meeting.recording')}</Text>
    </View>
  );
}
