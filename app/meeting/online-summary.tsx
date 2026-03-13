/**
 * 会议议事录 — 摘要 + 转写，与会议室模块统一风格
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  RefreshControl,
  Share,
} from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconIon } from '@/src/platform/IconIon';
import { Theme, rpx } from '@/constants/theme';

const TAB_ACTIVE_COLOR = '#409eff';
import {
  getMeetingSummaries,
  generateSummary,
  getTranscriptions,
  getMeetingRecordings,
  type MeetingSummaryResp,
  type MeetingTranscriptionResp,
  type MeetingRecordingVO,
} from '@/src/services/meeting/online';

export default function OnlineMeetingSummaryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const meetingId = id ? Number(id) : 0;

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
  const [tab, setTab] = useState<'summary' | 'transcription' | 'recordings'>('summary');
  const [selectedLang, setSelectedLang] = useState<string>('');

  const isEmptyPlaceholder = useCallback((x: MeetingSummaryResp) => {
    const hasReal = (x.decisions || x.actionItems)?.trim?.();
    if (hasReal) return false;
    const sum = (x.summary || '').trim();
    if (!sum) return true;
    return /共0条转写|0\s*transcription|0件の文字起こし/i.test(sum);
  }, []);

  const fetchSummaryTab = useCallback(async (force = false) => {
    if (!meetingId || (loadingSummary && !force)) return;
    setLoadingSummary(true);
    if (force) setRefreshing(true);
    try {
      const [s, tr] = await Promise.all([
        getMeetingSummaries(meetingId),
        getTranscriptions(meetingId),
      ]);
      const filtered = (s ?? []).filter((x) => !isEmptyPlaceholder(x));
      setSummaries(filtered);
      setTranscriptions(tr ?? []);
      setLoadedSummary(true);
      setLoadedTranscription(true);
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
  }, [meetingId, loadingSummary, isEmptyPlaceholder]);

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

  const loadTabIfNeeded = useCallback((targetTab: 'summary' | 'transcription' | 'recordings') => {
    if (!meetingId) return;
    if (targetTab === 'summary' && !loadedSummary) fetchSummaryTab();
    else if (targetTab === 'transcription' && !loadedTranscription) fetchTranscriptionTab();
    else if (targetTab === 'recordings' && !loadedRecordings) fetchRecordingsTab();
  }, [meetingId, loadedSummary, loadedTranscription, loadedRecordings, fetchSummaryTab, fetchTranscriptionTab, fetchRecordingsTab]);

  useEffect(() => {
    loadTabIfNeeded(tab);
  }, [tab, loadTabIfNeeded]);

  const handleTabChange = useCallback((targetTab: 'summary' | 'transcription' | 'recordings') => {
    setTab(targetTab);
  }, []);

  const handleRefresh = useCallback(() => {
    if (tab === 'summary') fetchSummaryTab(true);
    else if (tab === 'transcription') fetchTranscriptionTab(true);
    else fetchRecordingsTab(true);
  }, [tab, fetchSummaryTab, fetchTranscriptionTab, fetchRecordingsTab]);

  const handleGenerate = useCallback(async () => {
    if (generating) return;
    if (transcriptions.length === 0) {
      Alert.alert(t('common.tip'), t('im.noTranscriptionCannotGenerate'));
      return;
    }
    setGenerating(true);
    try {
      await generateSummary(meetingId);
      Alert.alert('', t('im.summarySubmitHint'));
      await fetchSummaryTab(true);
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setGenerating(false);
    }
  }, [meetingId, generating, transcriptions.length, fetchSummaryTab, t]);

  const handleShareSummary = useCallback((item: MeetingSummaryResp) => {
    const parts: string[] = [];
    if (item.summary?.trim()) parts.push(`${t('im.meetingSummary')}:\n${item.summary.trim()}`);
    if (item.decisions?.trim()) parts.push(`${t('im.decisions')}:\n${item.decisions.trim()}`);
    if (item.actionItems?.trim()) parts.push(`${t('im.actionItems')}:\n${item.actionItems.trim()}`);
    const text = parts.join('\n\n');
    if (!text) return;
    Share.share({ message: text }).catch(() => {});
  }, [t]);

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

  const formatTimestamp = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const loadingCurrentTab =
    (tab === 'summary' && loadingSummary) ||
    (tab === 'transcription' && loadingTranscription) ||
    (tab === 'recordings' && loadingRecordings);

  return (
    <View style={s.page}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={s.backBtn}
          >
            <Text style={s.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>{t('im.meetingSummary')}</Text>
          <TouchableOpacity
            onPress={handleGenerate}
            disabled={generating || transcriptions.length === 0}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={s.rightBtn}
          >
            {generating ? (
              <ActivityIndicator size="small" color={TAB_ACTIVE_COLOR} />
            ) : (
              <IconIon
                name="sparkles-outline"
                size={22}
                color={transcriptions.length === 0 ? '#ccc' : TAB_ACTIVE_COLOR}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={s.tabBar}>
          <Pressable style={s.tab} onPress={() => handleTabChange('summary')}>
            <Text style={[s.tabText, tab === 'summary' && s.tabTextActive]}>
              {t('im.meetingSummaryTab')}
            </Text>
            {tab === 'summary' && <View style={s.tabIndicator} />}
          </Pressable>
          <Pressable style={s.tab} onPress={() => handleTabChange('transcription')}>
            <Text style={[s.tabText, tab === 'transcription' && s.tabTextActive]}>
              {t('im.meetingTranscription')}
            </Text>
            {tab === 'transcription' && <View style={s.tabIndicator} />}
          </Pressable>
          <Pressable style={s.tab} onPress={() => handleTabChange('recordings')}>
            <Text style={[s.tabText, tab === 'recordings' && s.tabTextActive]}>
              {t('meeting.recordings')}
            </Text>
            {tab === 'recordings' && <View style={s.tabIndicator} />}
          </Pressable>
        </View>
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
        ) : tab === 'summary' ? (
          summaries.length === 0 ? (
            <View style={s.emptyWrap}>
              <IconIon name="document-text-outline" size={48} color="#ccc" />
              <Text style={s.emptyText}>{t('im.meetingSummaryEmpty')}</Text>
            </View>
          ) : (
            <>
              {summaries.length > 1 && (
                <View style={s.langSwitcher}>
                  {summaries.map((item) => (
                    <Pressable
                      key={item.id}
                      style={[s.langBtn, selectedLang === item.language && s.langBtnActive]}
                      onPress={() => setSelectedLang(item.language || '')}
                    >
                      <Text style={[s.langBtnText, selectedLang === item.language && s.langBtnTextActive]}>
                        {item.language || t('common.unknown')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {summaries
                .filter((item) => !selectedLang || item.language === selectedLang)
                .map((item) => (
              <View key={item.id} style={s.card}>
                {item.summary ? (
                  <>
                    <Text style={s.cardLabel}>{t('im.meetingSummary')}</Text>
                    <Text style={s.cardText}>{item.summary}</Text>
                  </>
                ) : null}
                {item.decisions ? (
                  <>
                    <Text style={s.cardLabel}>{t('im.decisions')}</Text>
                    <Text style={s.cardText}>{item.decisions}</Text>
                  </>
                ) : null}
                {item.actionItems ? (
                  <>
                    <Text style={s.cardLabel}>{t('im.actionItems')}</Text>
                    <Text style={s.cardText}>{item.actionItems}</Text>
                  </>
                ) : null}
                <View style={s.metaRow}>
                  <Text style={s.metaText}>
                    {item.generatedAt ? formatTimestamp(item.generatedAt) : ''}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleShareSummary(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={s.shareBtn}
                  >
                    <IconIon name="share-outline" size={18} color={TAB_ACTIVE_COLOR} />
                    <Text style={s.shareBtnText}>{t('im.shareSummary')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            </>
          )
        ) : tab === 'transcription' ? (
          transcriptions.length === 0 ? (
            <View style={s.emptyWrap}>
              <IconIon name="chatbubble-ellipses-outline" size={48} color="#ccc" />
              <Text style={s.emptyText}>{t('im.noTranscriptions')}</Text>
            </View>
          ) : (
            <>
              <TouchableOpacity
                onPress={handleShareTranscriptions}
                style={s.exportHeader}
              >
                <IconIon name="share-outline" size={18} color={TAB_ACTIVE_COLOR} />
                <Text style={s.exportHeaderText}>{t('im.shareSummary')}</Text>
              </TouchableOpacity>
              {transcriptions.map((tr) => (
              <View key={tr.id} style={s.transRow}>
                <View style={s.transAvatar}>
                  <IconIon name="person" size={14} color="#fff" />
                </View>
                <View style={s.transContent}>
                  <View style={s.transHeader}>
                    <Text style={s.transSpeaker}>{tr.speakerName || t('im.speaker')}</Text>
                    {tr.language ? <Text style={s.transLang}>{tr.language}</Text> : null}
                  </View>
                  <Text style={s.transText}>{tr.textOriginal}</Text>
                  {tr.textMainLang ? (
                    <Text style={s.transTranslation}>{tr.textMainLang}</Text>
                  ) : null}
                </View>
              </View>
            ))}
            </>
          )
        ) : (
          recordings.length === 0 ? (
            <View style={s.emptyWrap}>
              <IconIon name="videocam-outline" size={48} color="#ccc" />
              <Text style={s.emptyText}>{t('meeting.noRecordings')}</Text>
            </View>
          ) : (
            recordings.map((r, i) => (
              <View key={r.id} style={s.recordingRow}>
                {i > 0 && <View style={s.recordingDivider} />}
                <View style={s.recordingContent}>
                  <IconIon name="videocam-outline" size={20} color={Theme.primary} />
                  <View style={s.recordingInfo}>
                    <Text style={s.recordingLabel} numberOfLines={1}>
                      {r.fileUrl ? r.fileUrl.split('/').pop() ?? t('meeting.recordingFile') : t('meeting.recordingFile')}
                    </Text>
                    {r.createTime && (
                      <Text style={s.recordingTime}>
                        {formatTimestamp(r.createTime)}
                      </Text>
                    )}
                  </View>
                  <View style={s.recordingActions}>
                    {r.fileUrl && (
                      <>
                        <TouchableOpacity
                          onPress={() => ExpoLinking.openURL(r.fileUrl!)}
                          style={s.recordingActionBtn}
                        >
                          <IconIon name="download-outline" size={18} color={Theme.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={async () => {
                            try {
                              await Share.share({ message: r.fileUrl ?? '', url: r.fileUrl });
                            } catch { /* user cancelled */ }
                          }}
                          style={s.recordingActionBtn}
                        >
                          <IconIon name="share-outline" size={18} color={Theme.primary} />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              </View>
            ))
          )
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { backgroundColor: Theme.bgWhite },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center', zIndex: 1 },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: {
    position: 'absolute', left: 0, right: 0,
    textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary,
  },
  rightBtn: { width: 32, alignItems: 'flex-end', justifyContent: 'center', zIndex: 1 },

  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e5e5',
  },
  tab: {
    paddingVertical: 10,
    marginRight: 24,
    alignItems: 'center',
    position: 'relative',
  },
  tabText: { fontSize: 15, color: '#909399' },
  tabTextActive: { color: TAB_ACTIVE_COLOR },
  tabIndicator: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 2, backgroundColor: TAB_ACTIVE_COLOR, borderRadius: 1,
  },

  body: { flex: 1 },
  bodyContent: { padding: rpx(24), flexGrow: 1 },
  tabLoadingWrap: { flex: 1, minHeight: 200, justifyContent: 'center', alignItems: 'center' },

  langSwitcher: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rpx(12),
    marginBottom: rpx(20),
  },
  langBtn: {
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(12),
    borderRadius: rpx(8),
    backgroundColor: '#f0f0f0',
  },
  langBtnActive: { backgroundColor: TAB_ACTIVE_COLOR },
  langBtnText: { fontSize: rpx(26), color: Theme.textSecondary },
  langBtnTextActive: { color: '#fff', fontWeight: '600' },

  emptyWrap: { alignItems: 'center', paddingTop: rpx(120) },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary, marginTop: rpx(20) },

  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(28),
    marginBottom: rpx(20),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  cardLabel: { fontSize: rpx(28), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(10), marginTop: rpx(16) },
  cardText: { fontSize: rpx(26), color: Theme.textSecondary, lineHeight: rpx(40) },
  metaRow: {
    marginTop: rpx(20),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f0f0f0',
    paddingTop: rpx(16),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: { fontSize: rpx(22), color: '#aaa', flex: 1 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: rpx(6) },
  shareBtnText: { fontSize: rpx(24), color: TAB_ACTIVE_COLOR },

  exportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    marginBottom: rpx(16),
    alignSelf: 'flex-end',
  },
  exportHeaderText: { fontSize: rpx(26), color: TAB_ACTIVE_COLOR },
  transRow: {
    flexDirection: 'row',
    gap: rpx(16),
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(24),
    marginBottom: rpx(16),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  transAvatar: {
    width: rpx(48), height: rpx(48), borderRadius: rpx(24),
    backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center',
    marginTop: rpx(4),
  },
  transContent: { flex: 1 },
  transHeader: { flexDirection: 'row', alignItems: 'center', gap: rpx(12), marginBottom: rpx(8) },
  transSpeaker: { fontSize: rpx(26), fontWeight: '600', color: Theme.textPrimary },
  transLang: {
    fontSize: rpx(20), color: Theme.textSecondary,
    backgroundColor: '#f0f0f0', paddingHorizontal: rpx(10), paddingVertical: rpx(2), borderRadius: rpx(6),
  },
  transText: { fontSize: rpx(26), color: Theme.textPrimary, lineHeight: rpx(38) },
  transTranslation: { fontSize: rpx(24), color: Theme.textSecondary, lineHeight: rpx(36), marginTop: rpx(8), fontStyle: 'italic' },

  recordingRow: { marginBottom: rpx(16) },
  recordingDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#f0f0f0', marginVertical: rpx(8) },
  recordingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(12),
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(24),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  recordingInfo: { flex: 1, minWidth: 0 },
  recordingLabel: { fontSize: rpx(26), color: Theme.textPrimary, fontWeight: '500' },
  recordingTime: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  recordingActions: { flexDirection: 'row', gap: rpx(8) },
  recordingActionBtn: { padding: rpx(8) },
});
