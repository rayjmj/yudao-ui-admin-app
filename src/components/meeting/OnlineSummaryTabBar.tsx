import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { onlineSummaryStyles as s } from '@/src/features/meeting/onlineSummaryStyles';
import type { SummaryTab } from '@/src/features/meeting/onlineSummaryConstants';

interface OnlineSummaryTabBarProps {
  tab: SummaryTab;
  onTabChange: (t: SummaryTab) => void;
}

const TABS: SummaryTab[] = ['summary', 'transcription', 'recordings'];

export function OnlineSummaryTabBar({ tab, onTabChange }: OnlineSummaryTabBarProps) {
  const { t } = useTranslation();

  const labels: Record<SummaryTab, string> = {
    summary: t('im.meetingSummaryTab'),
    transcription: t('im.meetingTranscription'),
    recordings: t('meeting.recordings'),
  };

  return (
    <View style={s.tabBar}>
      {TABS.map((tKey) => (
        <Pressable key={tKey} style={s.tab} onPress={() => onTabChange(tKey)}>
          <Text style={[s.tabText, tab === tKey && s.tabTextActive]}>{labels[tKey]}</Text>
          {tab === tKey && <View style={s.tabIndicator} />}
        </Pressable>
      ))}
    </View>
  );
}
