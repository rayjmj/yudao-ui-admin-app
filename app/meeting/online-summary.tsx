/**
 * 会议议事录 — 摘要 + 转写，与会议室模块统一风格
 */
import React from 'react';
import { View, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';
import { useOnlineSummary } from '@/src/hooks/meeting/useOnlineSummary';
import {
  OnlineSummaryHeader,
  OnlineSummaryTabBar,
  OnlineSummaryTabContent,
} from '@/src/components/meeting';
import { onlineSummaryStyles as s } from '@/src/features/meeting/onlineSummaryStyles';

export default function OnlineMeetingSummaryScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useAppLocalSearchParams<{ id: string }>();
  const meetingId = id ? Number(id) : 0;

  const {
    tab,
    summaries,
    transcriptions,
    recordings,
    selectedLang,
    setSelectedLang,
    refreshing,
    generating,
    loadingCurrentTab,
    canGenerate,
    handleTabChange,
    handleRefresh,
    handleGenerate,
    handleShareSummary,
    handleShareTranscriptions,
  } = useOnlineSummary(meetingId);

  return (
    <View style={s.page}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <OnlineSummaryHeader
          generating={generating}
          canGenerate={canGenerate}
          onGenerate={handleGenerate}
        />
        <OnlineSummaryTabBar tab={tab} onTabChange={handleTabChange} />
      </View>

      <ScrollView
        style={s.body}
        contentContainerStyle={[s.bodyContent, { paddingBottom: insets.bottom + 20 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {loadingCurrentTab ? (
          <View style={s.tabLoadingWrap}>
            <ActivityIndicator size="large" color={Theme.primary} />
          </View>
        ) : (
          <OnlineSummaryTabContent
            tab={tab}
            summaries={summaries}
            transcriptions={transcriptions}
            recordings={recordings}
            selectedLang={selectedLang}
            onSelectLang={setSelectedLang}
            onShareSummary={handleShareSummary}
            onShareTranscriptions={handleShareTranscriptions}
          />
        )}
      </ScrollView>
    </View>
  );
}
