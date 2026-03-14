import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Platform } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { HangUp } from './MeetingOverlays';

const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },
  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusText: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', paddingHorizontal: 32, marginTop: 12 },
  controlBar: { paddingTop: 16, alignItems: 'center' },
  retryBtn: { marginTop: 24, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.2)' },
  retryText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});

interface PlaceholderProps {
  insets: { top: number; bottom: number };
  onEndMeeting: () => void;
  t: (key: string) => string;
}

export function HarmonyPlaceholder({ insets, onEndMeeting, t }: PlaceholderProps) {
  return (
    <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={S.centerArea}>
        <IconIon name="videocam-outline" size={64} color="#555" />
        <Text style={S.statusText}>{t('im.callHarmonyPlaceholder')}</Text>
      </View>
      <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>
    </View>
  );
}

const isPcConnectionError = (msg: string) => /pc connection|could not establish/i.test(msg);

export function ErrorPlaceholder({ insets, onEndMeeting, t, err, onRetry }: PlaceholderProps & { err: string; onRetry: () => void }) {
  const showSimulatorHint = Platform.OS === 'ios' && isPcConnectionError(err);
  return (
    <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={S.centerArea}>
        <IconIon name="alert-circle-outline" size={48} color="#e74c3c" />
        <Text style={[S.statusText, { marginTop: 16 }]}>{err}</Text>
        {showSimulatorHint && (
          <Text style={[S.statusText, { marginTop: 12, opacity: 0.8, fontSize: 13 }]}>
            {t('im.simulatorPcHint')}
          </Text>
        )}
        <Pressable style={({ pressed }) => [S.retryBtn, pressed && { opacity: 0.8 }]} onPress={onRetry}>
          <Text style={S.retryText}>{t('im.retry')}</Text>
        </Pressable>
      </View>
      <View style={[S.controlBar, { paddingBottom: insets.bottom + 20 }]}>
        <HangUp onPress={onEndMeeting} label={t('im.endCall')} />
      </View>
    </View>
  );
}

export function LoadingPlaceholder({ insets, t }: Omit<PlaceholderProps, 'onEndMeeting'>) {
  return (
    <View style={[S.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={S.centerArea}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={S.statusText}>{t('im.connecting')}</Text>
      </View>
    </View>
  );
}
