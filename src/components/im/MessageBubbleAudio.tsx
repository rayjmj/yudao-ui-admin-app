/**
 * IM 语音消息气泡
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { imRoomStyles as s, VOICE_BUBBLE_SELF_COLOR, VOICE_BUBBLE_OTHER_COLOR, BUBBLE_MAX_W_STYLE } from './ImRoomStyles';
import type { RcMessage } from '@/src/services/im/rocketChat';

export type MessageBubbleAudioProps = {
  item: RcMessage;
  audioAtts: Array<{ audio_url?: string; description?: string }>;
  hasText: boolean;
  imageAttsLength: number;
  self: boolean;
  playingUrl: string | null;
  voiceTranscriptionMap: Record<string, string | 'loading'>;
  voiceDurationMap: Record<string, number>;
  voicePlayFrame: number;
  getRcFileUrl: (path?: string) => string;
  playAudio: (url: string, msgId?: string) => void;
  stopAudio: () => void;
  multiSelectMode: boolean;
  toggleSelect: () => void;
  onLongPress: (e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => void;
  msgMeasureRef: React.MutableRefObject<Record<string, unknown>>;
  t: (key: string, opts?: { [k: string]: number | string }) => string;
};

export function MessageBubbleAudio({
  item,
  audioAtts,
  hasText,
  imageAttsLength,
  self,
  playingUrl,
  voiceTranscriptionMap,
  voiceDurationMap,
  voicePlayFrame,
  getRcFileUrl,
  playAudio,
  stopAudio,
  multiSelectMode,
  toggleSelect,
  onLongPress,
  msgMeasureRef,
  t,
}: MessageBubbleAudioProps) {
  return (
    <>
      {audioAtts.map((att, i) => {
        const full = getRcFileUrl(att.audio_url!);
        const playing = playingUrl === full;
        const isFirstContent = !hasText && imageAttsLength === 0 && i === 0;
        const transcription = voiceTranscriptionMap[item._id];
        const raw = (att.description?.trim() || item.msg?.trim() || '').trim();
        const fromDesc = (() => {
          if (!raw || raw === '语音消息') return null;
          const num = raw.replace(/["''秒s]/g, '').trim();
          const n = parseInt(num, 10);
          if (!Number.isNaN(n) && n >= 0) return `${n}"`;
          return null;
        })();
        const durationSec = voiceDurationMap[item._id] ?? (fromDesc != null ? parseInt(String(fromDesc).replace(/"/g, ''), 10) : 0);
        const durationLabel = fromDesc ?? (voiceDurationMap[item._id] != null ? `${voiceDurationMap[item._id]}"` : '0"');
        const cappedSec = Math.min(Number.isNaN(durationSec) ? 0 : Math.max(0, durationSec), 60);
        const bubbleWidth = 80 + cappedSec * 3;
        return (
          <View key={`aud-${i}`} style={!hasText && imageAttsLength === 0 && i === 0 ? undefined : { marginTop: 4 }}>
            <Pressable
              ref={isFirstContent ? (r) => { if (r) msgMeasureRef.current[item._id] = r; } : undefined}
              {...(isFirstContent && { collapsable: false })}
              style={[
                s.audioBubble,
                { backgroundColor: self ? VOICE_BUBBLE_SELF_COLOR : VOICE_BUBBLE_OTHER_COLOR },
                { width: bubbleWidth, maxWidth: BUBBLE_MAX_W_STYLE },
              ]}
              onPress={
                multiSelectMode
                  ? toggleSelect
                  : () => {
                      if (playing) {
                        stopAudio();
                      } else {
                        playAudio(att.audio_url!, item._id);
                      }
                    }
              }
              onLongPress={onLongPress}
              delayLongPress={400}
            >
              <Text style={[s.audioDuration, self ? s.audioDurationSelf : s.audioDurationOther]}>{durationLabel}</Text>
              {(() => {
                const arcColor = self ? s.audioArcSelf : s.audioArcOther;
                return playing ? (
                  <View style={s.audioWaveArcs}>
                    {voicePlayFrame === 0 && <View style={[s.audioArc, arcColor, s.audioArcSm]} />}
                    {voicePlayFrame === 1 && (
                      <>
                        <View style={[s.audioArc, arcColor, s.audioArcSm]} />
                        <View style={[s.audioArc, arcColor, s.audioArcMd]} />
                      </>
                    )}
                    {voicePlayFrame === 2 && (
                      <>
                        <View style={[s.audioArc, arcColor, s.audioArcSm]} />
                        <View style={[s.audioArc, arcColor, s.audioArcMd]} />
                        <View style={[s.audioArc, arcColor, s.audioArcLg]} />
                      </>
                    )}
                  </View>
                ) : (
                  <View style={s.audioWaveArcs}>
                    <View style={[s.audioArc, arcColor, s.audioArcSm]} />
                    <View style={[s.audioArc, arcColor, s.audioArcMd]} />
                    <View style={[s.audioArc, arcColor, s.audioArcLg]} />
                  </View>
                );
              })()}
            </Pressable>
            {transcription && transcription !== 'loading' && (
              <Text style={s.voiceTranscription}>{transcription}</Text>
            )}
            {transcription === 'loading' && (
              <Text style={s.voiceTranscriptionLoading}>{t('im.transcribing')}</Text>
            )}
          </View>
        );
      })}
    </>
  );
}
