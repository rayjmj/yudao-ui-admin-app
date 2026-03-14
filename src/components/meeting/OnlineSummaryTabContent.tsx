import React from 'react';
import { View, Text, TouchableOpacity, Pressable } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import {
  type MeetingSummaryResp,
  type MeetingTranscriptionResp,
  type MeetingRecordingVO,
} from '@/src/services/meeting/online';
import { formatTimestamp } from '@/src/features/meeting/onlineSummaryUtils';
import { TAB_ACTIVE_COLOR } from '@/src/features/meeting/onlineSummaryConstants';
import { onlineSummaryStyles as s } from '@/src/features/meeting/onlineSummaryStyles';
import type { SummaryTab } from '@/src/features/meeting/onlineSummaryConstants';

interface OnlineSummaryTabContentProps {
  tab: SummaryTab;
  summaries: MeetingSummaryResp[];
  transcriptions: MeetingTranscriptionResp[];
  recordings: MeetingRecordingVO[];
  selectedLang: string;
  onSelectLang: (lang: string) => void;
  onShareSummary: (item: MeetingSummaryResp) => void;
  onShareTranscriptions: () => void;
}

export function OnlineSummaryTabContent({
  tab,
  summaries,
  transcriptions,
  recordings,
  selectedLang,
  onSelectLang,
  onShareSummary,
  onShareTranscriptions,
}: OnlineSummaryTabContentProps) {
  const { t } = useTranslation();

  if (tab === 'summary') {
    if (summaries.length === 0) {
      return (
        <View style={s.emptyWrap}>
          <IconIon name="document-text-outline" size={48} color="#ccc" />
          <Text style={s.emptyText}>{t('im.meetingSummaryEmpty')}</Text>
        </View>
      );
    }
    return (
      <>
        {summaries.length > 1 && (
          <View style={s.langSwitcher}>
            {summaries.map((item) => (
              <Pressable
                key={item.id}
                style={[s.langBtn, selectedLang === item.language && s.langBtnActive]}
                onPress={() => onSelectLang(item.language || '')}
              >
                <Text
                  style={[
                    s.langBtnText,
                    selectedLang === item.language && s.langBtnTextActive,
                  ]}
                >
                  {item.language || t('common.unknown')}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {summaries
          .filter((item) => !selectedLang || item.language === selectedLang)
          .map((item) => (
            <SummaryCard
              key={item.id}
              item={item}
              onShare={() => onShareSummary(item)}
              formatTimestamp={formatTimestamp}
              t={t}
            />
          ))}
      </>
    );
  }

  if (tab === 'transcription') {
    if (transcriptions.length === 0) {
      return (
        <View style={s.emptyWrap}>
          <IconIon name="chatbubble-ellipses-outline" size={48} color="#ccc" />
          <Text style={s.emptyText}>{t('im.noTranscriptions')}</Text>
        </View>
      );
    }
    return (
      <>
        <TouchableOpacity onPress={onShareTranscriptions} style={s.exportHeader}>
          <IconIon name="share-outline" size={18} color={TAB_ACTIVE_COLOR} />
          <Text style={s.exportHeaderText}>{t('im.shareSummary')}</Text>
        </TouchableOpacity>
        {transcriptions.map((tr) => (
          <TranscriptionRow key={tr.id} tr={tr} t={t} />
        ))}
      </>
    );
  }

  // recordings
  if (recordings.length === 0) {
    return (
      <View style={s.emptyWrap}>
        <IconIon name="videocam-outline" size={48} color="#ccc" />
        <Text style={s.emptyText}>{t('meeting.noRecordings')}</Text>
      </View>
    );
  }
  return (
    <>
      {recordings.map((r, i) => (
        <RecordingRow key={r.id} recording={r} index={i} t={t} />
      ))}
    </>
  );
}

function SummaryCard({
  item,
  onShare,
  formatTimestamp,
  t,
}: {
  item: MeetingSummaryResp;
  onShare: () => void;
  formatTimestamp: (iso: string) => string;
  t: (key: string) => string;
}) {
  return (
    <View style={s.card}>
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
          onPress={onShare}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={s.shareBtn}
        >
          <IconIon name="share-outline" size={18} color={TAB_ACTIVE_COLOR} />
          <Text style={s.shareBtnText}>{t('im.shareSummary')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function TranscriptionRow({
  tr,
  t,
}: {
  tr: MeetingTranscriptionResp;
  t: (key: string) => string;
}) {
  return (
    <View style={s.transRow}>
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
  );
}

function RecordingRow({
  recording,
  index,
  t,
}: {
  recording: MeetingRecordingVO;
  index: number;
  t: (key: string) => string;
}) {
  const label = recording.fileUrl
    ? recording.fileUrl.split('/').pop() ?? t('meeting.recordingFile')
    : t('meeting.recordingFile');

  return (
    <View style={s.recordingRow}>
      {index > 0 && <View style={s.recordingDivider} />}
      <View style={s.recordingContent}>
        <IconIon name="videocam-outline" size={20} color={Theme.primary} />
        <View style={s.recordingInfo}>
          <Text style={s.recordingLabel} numberOfLines={1}>
            {label}
          </Text>
          {recording.createTime && (
            <Text style={s.recordingTime}>
              {formatTimestamp(recording.createTime)}
            </Text>
          )}
        </View>
        <View style={s.recordingActions}>
          {recording.fileUrl && (
            <>
              <TouchableOpacity
                onPress={() => ExpoLinking.openURL(recording.fileUrl!)}
                style={s.recordingActionBtn}
              >
                <IconIon name="download-outline" size={18} color={Theme.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  try {
                    await Share.share({
                      message: recording.fileUrl ?? '',
                      url: recording.fileUrl,
                    });
                  } catch {
                    /* user cancelled */
                  }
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
  );
}
