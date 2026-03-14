/**
 * 会议议事录（摘要/转写/录制）数据与操作
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  getMeetingSummaries,
  generateSummary,
  getTranscriptions,
  getMeetingRecordings,
  type MeetingSummaryResp,
  type MeetingTranscriptionResp,
  type MeetingRecordingVO,
} from '@/src/services/meeting/online';
import { isEmptyPlaceholder } from '@/src/features/meeting/onlineSummaryUtils';
import type { SummaryTab } from '@/src/features/meeting/onlineSummaryConstants';

export function useOnlineSummary(meetingId: number) {
  const { t } = useTranslation();

  const [summaries, setSummaries] = useState<MeetingSummaryResp[]>([]);
  const [transcriptions, setTranscriptions] = useState<MeetingTranscriptionResp[]>([]);
  const [recordings, setRecordings] = useState<MeetingRecordingVO[]>([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingTranscription, setLoadingTranscription] = useState(false);
  const [loadingRecordings, setLoadingRecordings] = useState(false);
  const [loadedSummary, setLoadedSummary] = useState(false);
  const [loadedTranscription, setLoadedTranscription] = useState(false);
  const [loadedRecordings, setLoadedRecordings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [tab, setTab] = useState<SummaryTab>('summary');
  const [selectedLang, setSelectedLang] = useState<string>('');

  const fetchSummaryTab = useCallback(async (force = false) => {
    if (!meetingId || (loadingSummary && !force)) return;
    setLoadingSummary(true);
    if (force) setRefreshing(true);
    try {
      const s = await getMeetingSummaries(meetingId);
      const filtered = (s ?? []).filter((x) => !isEmptyPlaceholder(x));
      setSummaries(filtered);
      setLoadedSummary(true);
      setSelectedLang((prev) =>
        (prev === '' || !filtered.some((x) => x.language === prev)) && filtered.length > 0
          ? filtered[0].language || ''
          : prev
      );
    } catch {
      // ignore
    } finally {
      setLoadingSummary(false);
      setRefreshing(false);
    }
  }, [meetingId, loadingSummary]);

  const fetchTranscriptionTab = useCallback(async (force = false) => {
    if (!meetingId || (loadingTranscription && !force)) return;
    setLoadingTranscription(true);
    if (force) setRefreshing(true);
    try {
      const tr = await getTranscriptions(meetingId);
      setTranscriptions(tr ?? []);
      setLoadedTranscription(true);
    } catch {
      // ignore
    } finally {
      setLoadingTranscription(false);
      setRefreshing(false);
    }
  }, [meetingId, loadingTranscription]);

  const fetchRecordingsTab = useCallback(async (force = false) => {
    if (!meetingId || (loadingRecordings && !force)) return;
    setLoadingRecordings(true);
    if (force) setRefreshing(true);
    try {
      const recs = await getMeetingRecordings(meetingId).catch(() => []);
      setRecordings(recs ?? []);
      setLoadedRecordings(true);
    } catch {
      // ignore
    } finally {
      setLoadingRecordings(false);
      setRefreshing(false);
    }
  }, [meetingId, loadingRecordings]);

  const loadTabIfNeeded = useCallback(
    (targetTab: SummaryTab) => {
      if (!meetingId) return;
      if (targetTab === 'summary' && !loadedSummary) fetchSummaryTab();
      else if (targetTab === 'transcription' && !loadedTranscription) fetchTranscriptionTab();
      else if (targetTab === 'recordings' && !loadedRecordings) fetchRecordingsTab();
    },
    [
      meetingId,
      loadedSummary,
      loadedTranscription,
      loadedRecordings,
      fetchSummaryTab,
      fetchTranscriptionTab,
      fetchRecordingsTab,
    ]
  );

  useEffect(() => {
    loadTabIfNeeded(tab);
  }, [tab, loadTabIfNeeded]);

  const handleTabChange = useCallback((targetTab: SummaryTab) => {
    setTab(targetTab);
  }, []);

  const handleRefresh = useCallback(() => {
    if (tab === 'summary') fetchSummaryTab(true);
    else if (tab === 'transcription') fetchTranscriptionTab(true);
    else fetchRecordingsTab(true);
  }, [tab, fetchSummaryTab, fetchTranscriptionTab, fetchRecordingsTab]);

  const handleGenerate = useCallback(async () => {
    if (generating) return;
    setGenerating(true);
    try {
      let tr = transcriptions;
      if (!loadedTranscription) {
        tr = await getTranscriptions(meetingId);
        setTranscriptions(tr ?? []);
        setLoadedTranscription(true);
      }
      if (!tr || tr.length === 0) {
        Alert.alert(t('common.tip'), t('im.noTranscriptionCannotGenerate'));
        return;
      }
      await generateSummary(meetingId);
      Alert.alert('', t('im.summarySubmitHint'));
      await fetchSummaryTab(true);
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setGenerating(false);
    }
  }, [meetingId, generating, transcriptions, loadedTranscription, fetchSummaryTab, t]);

  const handleShareSummary = useCallback(
    (item: MeetingSummaryResp) => {
      const parts: string[] = [];
      if (item.summary?.trim()) parts.push(`${t('im.meetingSummary')}:\n${item.summary.trim()}`);
      if (item.decisions?.trim()) parts.push(`${t('im.decisions')}:\n${item.decisions.trim()}`);
      if (item.actionItems?.trim()) parts.push(`${t('im.actionItems')}:\n${item.actionItems.trim()}`);
      const text = parts.join('\n\n');
      if (!text) return;
      Share.share({ message: text }).catch(() => {});
    },
    [t]
  );

  const handleShareTranscriptions = useCallback(() => {
    const lines = transcriptions.map((tr) => {
      const speaker = tr.speakerName || t('im.speaker');
      const lang = tr.language ? ` [${tr.language}]` : '';
      const main = tr.textMainLang ? `\n  → ${tr.textMainLang}` : '';
      return `${speaker}${lang}: ${tr.textOriginal}${main}`;
    });
    const text = lines.join('\n\n');
    if (!text) return;
    Share.share({ message: text }).catch(() => {});
  }, [transcriptions, t]);

  const loadingCurrentTab =
    (tab === 'summary' && loadingSummary) ||
    (tab === 'transcription' && loadingTranscription) ||
    (tab === 'recordings' && loadingRecordings);

  const canGenerate = !loadedTranscription || transcriptions.length > 0;

  return {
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
  };
}
